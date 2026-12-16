/**
 * User Service
 * Handles all user-related data operations
 */

import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { User, UserRole } from '@/types';

/** Avatar depolama kovası — migration: 20261122_user_avatars.sql */
const AVATAR_BUCKET = 'avatars';

/** Kabul edilen görsel türleri. Kova da aynı listeyi zorluyor. */
export const AVATAR_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Request-scoped memoized current user. React cache() dedupes this across the
 * layout, the page, and any server action within a single request — turning
 * 3-4 auth round-trips per navigation into one.
 */
const getCurrentUserCached = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();
  if (!authUser) return null;
  const { data } = await supabase.from('users').select('*').eq('id', authUser.id).single();
  return (data as User) ?? null;
});

export interface CreateUserInput {
  email: string;
  password: string;
  full_name: string;
  role: UserRole;
}

export interface UpdateUserInput {
  full_name?: string;
  role?: UserRole;
  is_active?: boolean;
  /** Supabase Storage'daki public URL. null = avatarı kaldır. */
  avatar_url?: string | null;
  // Contact & Payment fields
  phone?: string | null;
  iban?: string | null;
  bank_name?: string | null;
  address?: string | null;
  notes?: string | null;
}

export const userService = {
  /**
   * Get all users
   * Requires admin role for full list, otherwise returns empty
   */
  async getAll(): Promise<User[]> {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching users:', error.message);
      return [];
    }

    return data || [];
  },

  /** Aktif ekip: yalnız ad ve rol (içerik kartında kişi seçimi). Ücret/iletişim bilgisi taşımaz. */
  async getActivePeople(): Promise<{ id: string; name: string; role: string }[]> {
    const { data } = await createAdminClient()
      .from('users')
      .select('id, full_name, role')
      .eq('is_active', true)
      .order('full_name');
    return ((data ?? []) as { id: string; full_name: string; role: string }[])
      .map((u) => ({ id: u.id, name: u.full_name, role: u.role }));
  },

  /**
   * Active users of the given roles (id + name), via admin client. Used to
   * populate assignee pickers (e.g. choosing who voices a content card).
   */
  async getByRoles(roles: string[]): Promise<{ id: string; full_name: string }[]> {
    const adminClient = createAdminClient();
    const { data } = await adminClient
      .from('users')
      .select('id, full_name')
      .in('role', roles)
      .eq('is_active', true)
      .order('full_name');
    return (data as { id: string; full_name: string }[]) ?? [];
  },

  /**
   * Get user by ID
   */
  async getById(id: string): Promise<User | null> {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('Error fetching user:', error.message);
      return null;
    }

    return data;
  },

  /**
   * Get user by email
   */
  async getByEmail(email: string): Promise<User | null> {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .single();

    if (error) {
      return null;
    }

    return data;
  },

  /**
   * Get current authenticated user's profile
   */
  async getCurrentUser(): Promise<User | null> {
    return getCurrentUserCached();
  },

  /**
   * Create a new user (admin only)
   * Creates auth user and public.users profile
   */
  async create(input: CreateUserInput): Promise<{ user: User | null; error?: string }> {
    const adminClient = createAdminClient();

    // 1. Create auth user
    const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
    });

    if (authError) {
      console.error('Error creating auth user:', authError.message);
      return { user: null, error: authError.message };
    }

    if (!authData.user) {
      return { user: null, error: 'Failed to create auth user' };
    }

    // 2. Create public.users profile
    const { data: profile, error: profileError } = await adminClient
      .from('users')
      .insert({
        id: authData.user.id,
        email: input.email,
        full_name: input.full_name,
        role: input.role,
        is_active: true,
      })
      .select()
      .single();

    if (profileError) {
      console.error('Error creating user profile:', profileError.message);
      // Rollback: delete auth user
      await adminClient.auth.admin.deleteUser(authData.user.id);
      return { user: null, error: profileError.message };
    }

    return { user: profile };
  },

  /**
   * Update user profile (admin only)
   */
  async update(id: string, input: UpdateUserInput): Promise<{ user: User | null; error?: string }> {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('users')
      .update({
        ...input,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating user:', error.message);
      return { user: null, error: error.message };
    }

    return { user: data };
  },

  /**
   * Instantly change a user's login email and/or password (admin only).
   * Uses the Supabase admin API; email is set confirmed so it works right away.
   * The public.users.email is kept in sync when the email changes.
   */
  async updateCredentials(
    id: string,
    input: { email?: string; password?: string }
  ): Promise<{ error?: string }> {
    const adminClient = createAdminClient();

    const payload: { email?: string; password?: string; email_confirm?: boolean } = {};
    if (input.email) { payload.email = input.email; payload.email_confirm = true; }
    if (input.password) payload.password = input.password;
    if (!payload.email && !payload.password) return { error: 'Değişiklik yok' };

    const { error } = await adminClient.auth.admin.updateUserById(id, payload);
    if (error) return { error: error.message };

    if (input.email) {
      await adminClient
        .from('users')
        .update({ email: input.email, updated_at: new Date().toISOString() })
        .eq('id', id);
    }
    return {};
  },

  /**
   * Tarayıcının doğrudan dosya yükleyebileceği kısa ömürlü imzalı adres.
   *
   * Dosya sunucu aksiyonundan geçmez: Vercel'in serverless gövde sınırına
   * takılmasın diye sponsor dosyalarında da aynı yol kullanılıyor. Kovada
   * yazma politikası tanımlı olmadığından bu imzayı yalnızca service role
   * üretebilir — yani yalnızca admin aksiyonu.
   */
  async createAvatarUploadUrl(
    userId: string,
    contentType: string
  ): Promise<{ path?: string; token?: string; error?: string }> {
    const extension = AVATAR_MIME_EXTENSIONS[contentType];
    if (!extension) {
      return { error: 'Yalnızca JPG, PNG veya WebP yüklenebilir' };
    }

    const admin = createAdminClient();
    // Zaman damgası dosya adında: tarayıcı ve CDN eski avatarı önbellekten
    // servis etmesin. Aynı yola yazsaydık değişiklik saatlerce görünmezdi.
    const path = `${userId}/${Date.now()}.${extension}`;
    const { data, error } = await admin.storage.from(AVATAR_BUCKET).createSignedUploadUrl(path);
    if (error || !data) {
      return { error: error?.message ?? 'Yükleme adresi alınamadı' };
    }
    return { path: data.path, token: data.token };
  },

  /** Yüklenen dosyanın kalıcı public adresi. */
  avatarPublicUrl(path: string): string {
    const admin = createAdminClient();
    return admin.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
  },

  /**
   * Kullanıcının bu dosya dışındaki eski avatarlarını siler.
   *
   * Her yükleme yeni bir yola yazdığı için temizlenmezse kova sonsuza kadar
   * büyür. Silme başarısız olursa işlem düşmez: kalan dosya zararsız, ama
   * avatarın kaydedilememesi kullanıcı için gerçek bir hata olurdu.
   */
  async pruneAvatars(userId: string, keepPath?: string): Promise<void> {
    try {
      const admin = createAdminClient();
      const { data: files } = await admin.storage.from(AVATAR_BUCKET).list(userId);
      const stale = (files ?? [])
        .map((f) => `${userId}/${f.name}`)
        .filter((p) => p !== keepPath);
      if (stale.length > 0) {
        await admin.storage.from(AVATAR_BUCKET).remove(stale);
      }
    } catch {
      console.error(`[user.service] ${userId} eski avatarları temizlenemedi`);
    }
  },

  /**
   * Toggle user active status (soft disable)
   */
  async toggleStatus(id: string): Promise<{ user: User | null; error?: string }> {
    const supabase = await createClient();

    // Get current status
    const { data: currentUser, error: fetchError } = await supabase
      .from('users')
      .select('is_active')
      .eq('id', id)
      .single();

    if (fetchError || !currentUser) {
      return { user: null, error: 'User not found' };
    }

    // Toggle status
    const { data, error } = await supabase
      .from('users')
      .update({
        is_active: !currentUser.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error toggling user status:', error.message);
      return { user: null, error: error.message };
    }

    return { user: data };
  },

  /**
   * Permanently delete a user (admin only).
   * Removes the auth user; the public.users row and all ON DELETE CASCADE
   * related rows (work_items, payments, advances) are removed with it.
   */
  async delete(id: string): Promise<{ success: boolean; error?: string }> {
    const adminClient = createAdminClient();

    // Delete auth user — cascades to public.users and dependent rows
    const { error: authError } = await adminClient.auth.admin.deleteUser(id);
    if (authError) {
      console.error('Error deleting auth user:', authError.message);
      return { success: false, error: authError.message };
    }

    // Safety net: ensure the profile row is gone even if no FK cascade exists
    await adminClient.from('users').delete().eq('id', id);

    return { success: true };
  },

  /**
   * Get user stats
   */
  async getStats(): Promise<{
    total: number;
    active: number;
    inactive: number;
    byRole: Record<string, number>;
  }> {
    const supabase = await createClient();

    const { data, error } = await supabase.from('users').select('role, is_active');

    if (error || !data) {
      return { total: 0, active: 0, inactive: 0, byRole: {} };
    }

    const byRole: Record<string, number> = {};
    data.forEach((u) => {
      byRole[u.role] = (byRole[u.role] || 0) + 1;
    });

    return {
      total: data.length,
      active: data.filter((u) => u.is_active).length,
      inactive: data.filter((u) => !u.is_active).length,
      byRole,
    };
  },
};
