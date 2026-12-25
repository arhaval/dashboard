/**
 * Team Management Server Actions
 * Admin-only actions for user CRUD
 */

'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { userService, type UpdateUserInput } from '@/services';
import { USER_ROLES } from '@/constants';
import type { UserRole } from '@/types';

interface ActionResult {
  success: boolean;
  error?: string;
}

/**
 * Verify current user is admin
 */
async function verifyAdmin(): Promise<{ isAdmin: boolean; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !authUser) {
    return { isAdmin: false, error: 'Unauthorized' };
  }

  const { data: dbUser, error: userError } = await supabase
    .from('users')
    .select('role')
    .eq('id', authUser.id)
    .single();

  if (userError || !dbUser) {
    return { isAdmin: false, error: 'User not found' };
  }

  if (dbUser.role !== 'ADMIN') {
    return { isAdmin: false, error: 'Forbidden: Admin access required' };
  }

  return { isAdmin: true };
}

/** Supabase'in İngilizce hata metnini kişinin ne yapacağını söyleyen cümleye çevirir. */
function createErrorTR(message?: string): string {
  if (/already|duplicate/i.test(message ?? '')) return 'Bu e-posta daha önce kaydedilmiş. Başka bir e-posta yaz.';
  if (/password/i.test(message ?? '')) return 'Bu şifre kolay tahmin ediliyor, başka bir şifre yaz.';
  if (/email/i.test(message ?? '')) return 'E-posta adresi geçersiz.';
  return 'Kişi eklenemedi, tekrar dene.';
}

/**
 * Create a new team member (admin only)
 * Creates auth user + public.users profile
 */
export async function createTeamMember(input: {
  email: string;
  password: string;
  full_name: string;
  role: UserRole;
}): Promise<ActionResult> {
  // 1. Verify admin
  const { isAdmin, error: adminError } = await verifyAdmin();
  if (!isAdmin) {
    return { success: false, error: adminError };
  }

  // 2. Validate input
  if (!input.email || !input.password || !input.full_name || !input.role) {
    return { success: false, error: 'Bütün alanları doldur' };
  }

  if (input.password.length < 8) {
    return { success: false, error: 'Şifre en az 8 karakter olmalı' };
  }

  const validRoles = USER_ROLES;
  if (!validRoles.includes(input.role)) {
    return { success: false, error: 'Invalid role' };
  }

  // 3. Create user via service
  const result = await userService.create({ ...input, email: input.email.trim(), full_name: input.full_name.trim() });

  if (result.error || !result.user) {
    return { success: false, error: createErrorTR(result.error) };
  }

  // 4. Revalidate team page
  revalidatePath('/team');

  return { success: true };
}

/**
 * Update team member role (admin only)
 */
export async function updateTeamMemberRole(
  userId: string,
  newRole: UserRole
): Promise<ActionResult> {
  // 1. Verify admin
  const { isAdmin, error: adminError } = await verifyAdmin();
  if (!isAdmin) {
    return { success: false, error: adminError };
  }

  // 2. Validate role
  const validRoles = USER_ROLES;
  if (!validRoles.includes(newRole)) {
    return { success: false, error: 'Invalid role' };
  }

  // 3. Get current user to prevent self-demotion
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (authUser?.id === userId) {
    return { success: false, error: 'Cannot change your own role' };
  }

  // 4. Update user role
  const result = await userService.update(userId, { role: newRole });

  if (result.error || !result.user) {
    return { success: false, error: result.error || 'Failed to update role' };
  }

  // 5. Revalidate team page
  revalidatePath('/team');

  return { success: true };
}

/**
 * Toggle team member active status (admin only)
 */
export async function toggleTeamMemberStatus(userId: string): Promise<ActionResult> {
  // 1. Verify admin
  const { isAdmin, error: adminError } = await verifyAdmin();
  if (!isAdmin) {
    return { success: false, error: adminError };
  }

  // 2. Get current user to prevent self-deactivation
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (authUser?.id === userId) {
    return { success: false, error: 'Cannot deactivate your own account' };
  }

  // 3. Toggle status
  const result = await userService.toggleStatus(userId);

  if (result.error || !result.user) {
    return { success: false, error: result.error || 'Failed to toggle status' };
  }

  // 4. Revalidate team page
  revalidatePath('/team');

  return { success: true };
}

/**
 * Permanently delete a team member (admin only).
 * Cascades to the member's work items, payments and advances.
 */
export async function deleteTeamMember(userId: string): Promise<ActionResult> {
  // 1. Verify admin
  const { isAdmin, error: adminError } = await verifyAdmin();
  if (!isAdmin) {
    return { success: false, error: adminError };
  }

  // 2. Prevent deleting yourself
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (authUser?.id === userId) {
    return { success: false, error: 'Kendi hesabını silemezsin' };
  }

  // 3. Delete via service
  const result = await userService.delete(userId);
  if (!result.success) {
    return { success: false, error: result.error || 'Silme başarısız' };
  }

  // 4. Revalidate team page
  revalidatePath('/team');

  return { success: true };
}

/**
 * Instantly change a member's login email and/or password (admin only).
 */
export async function updateTeamMemberCredentials(
  userId: string,
  input: { email?: string; password?: string }
): Promise<ActionResult> {
  const { isAdmin, error: adminError } = await verifyAdmin();
  if (!isAdmin) {
    return { success: false, error: adminError };
  }

  const email = input.email?.trim();
  const password = input.password;

  if (!email && !password) {
    return { success: false, error: 'E-posta veya yeni şifre girin' };
  }
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { success: false, error: 'Geçersiz e-posta adresi' };
  }
  if (password && password.length < 8) {
    return { success: false, error: 'Şifre en az 8 karakter olmalı' };
  }

  const result = await userService.updateCredentials(userId, {
    email: email || undefined,
    password: password || undefined,
  });
  if (result.error) {
    return { success: false, error: result.error };
  }

  revalidatePath('/team');
  return { success: true };
}

/**
 * Update team member profile (admin only)
 */
export async function updateTeamMember(
  userId: string,
  input: UpdateUserInput
): Promise<ActionResult> {
  // 1. Verify admin
  const { isAdmin, error: adminError } = await verifyAdmin();
  if (!isAdmin) {
    return { success: false, error: adminError };
  }

  // Avatar bu yoldan GEÇMEZ. İstemciden gelen serbest bir URL'i avatar_url'e
  // yazmak, panelin her ekranında dışarıdan bir görsel çağırmak demekti.
  // Avatarın tek kapısı saveTeamMemberAvatar: orada istemci yalnızca kendi
  // yüklediği dosyanın depolama yolunu verir, adresi sunucu üretir.
  const safeInput: UpdateUserInput = { ...input };
  delete safeInput.avatar_url;

  // 2. Validate input
  if (safeInput.full_name !== undefined && safeInput.full_name.trim() === '') {
    return { success: false, error: 'İsim boş olamaz' };
  }

  if (safeInput.role !== undefined) {
    const validRoles = USER_ROLES;
    if (!validRoles.includes(safeInput.role)) {
      return { success: false, error: 'Invalid role' };
    }

    // Prevent self-role-change
    const supabase = await createClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (authUser?.id === userId) {
      return { success: false, error: 'Cannot change your own role' };
    }
  }

  // 3. Update user
  const result = await userService.update(userId, safeInput);

  if (result.error || !result.user) {
    return { success: false, error: result.error || 'Failed to update user' };
  }

  // 4. Revalidate team page
  revalidatePath('/team');

  return { success: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// Avatar
//
// Akış üç adım: (1) admin yükleme bileti ister, (2) tarayıcı dosyayı doğrudan
// depolamaya PUT eder, (3) admin yolu kaydettirir ve sunucu public adresi
// türetir. Dosya hiçbir zaman sunucu aksiyonundan geçmez — Vercel'in gövde
// sınırına takılmaz — ve istemci hiçbir zaman bir URL dikte edemez.
// ─────────────────────────────────────────────────────────────────────────────

/** Adım 1: tarayıcının dosyayı doğrudan yükleyeceği kısa ömürlü imzalı adres. */
export async function createAvatarUploadTicket(
  userId: string,
  contentType: string
): Promise<{ success: boolean; path?: string; token?: string; error?: string }> {
  const { isAdmin, error: adminError } = await verifyAdmin();
  if (!isAdmin) return { success: false, error: adminError };

  const result = await userService.createAvatarUploadUrl(userId, contentType);
  if (result.error) return { success: false, error: result.error };

  return { success: true, path: result.path, token: result.token };
}

/** Adım 3: yüklenen dosyayı kullanıcının avatarı yap. */
export async function saveTeamMemberAvatar(
  userId: string,
  storagePath: string
): Promise<ActionResult> {
  const { isAdmin, error: adminError } = await verifyAdmin();
  if (!isAdmin) return { success: false, error: adminError };

  // Yol bu kullanıcıya ait olmalı: aksi halde bir admin, başka bir kullanıcının
  // dosyasını onun avatarı olarak kaydettirebilirdi. Yollar `<userId>/<dosya>`.
  if (!storagePath || !storagePath.startsWith(`${userId}/`) || storagePath.includes('..')) {
    return { success: false, error: 'Geçersiz dosya yolu' };
  }

  // Adres istemciden değil, depolamadan türetiliyor.
  const publicUrl = userService.avatarPublicUrl(storagePath);

  const result = await userService.update(userId, { avatar_url: publicUrl });
  if (result.error || !result.user) {
    return { success: false, error: result.error || 'Avatar kaydedilemedi' };
  }

  // Kaydettikten SONRA temizle: silme önce yapılsaydı ve kayıt düşseydi
  // kullanıcı hem eski hem yeni avatarsız kalırdı.
  await userService.pruneAvatars(userId, storagePath);

  revalidateAvatarViews();
  return { success: true };
}

/** Avatarı kaldır — baş harflere geri dön. */
export async function removeTeamMemberAvatar(userId: string): Promise<ActionResult> {
  const { isAdmin, error: adminError } = await verifyAdmin();
  if (!isAdmin) return { success: false, error: adminError };

  const result = await userService.update(userId, { avatar_url: null });
  if (result.error || !result.user) {
    return { success: false, error: result.error || 'Avatar kaldırılamadı' };
  }

  await userService.pruneAvatars(userId);

  revalidateAvatarViews();
  return { success: true };
}

/**
 * Avatar ve isim yalnızca ekip sayfasında görünmüyor: header'daki kullanıcı
 * menüsü her sayfada duruyor, atama listeleri içerik ekranlarında. Yalnızca
 * /team tazelenseydi değişiklik diğer ekranlarda bir sonraki tam yüklemeye
 * kadar eski kalırdı.
 */
function revalidateAvatarViews() {
  revalidatePath('/team');
  revalidatePath('/', 'layout');
}
