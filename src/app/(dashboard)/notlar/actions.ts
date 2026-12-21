'use server';

import { revalidatePath } from 'next/cache';
import { userService } from '@/services';
import { userNoteService } from '@/services/user-note.service';

/**
 * Notlar herkesin kendi defteri: yetki kontrolü "bu sayfayı görebiliyor mu"
 * değil, "bu not onun mu". Sahiplik servis katmanında sorgunun parçası.
 */
async function me() {
  const user = await userService.getCurrentUser();
  return user ? user.id : null;
}

export async function addNote(formData: FormData): Promise<{ error?: string }> {
  const userId = await me();
  if (!userId) return { error: 'Oturum bulunamadı' };

  const res = await userNoteService.create(userId, String(formData.get('body') ?? ''));
  if (!res.error) revalidatePath('/notlar');
  return res;
}

export async function editNote(id: string, body: string): Promise<{ error?: string }> {
  const userId = await me();
  if (!userId) return { error: 'Oturum bulunamadı' };

  const res = await userNoteService.update(userId, id, body);
  if (!res.error) revalidatePath('/notlar');
  return res;
}

export async function deleteNote(id: string): Promise<{ error?: string }> {
  const userId = await me();
  if (!userId) return { error: 'Oturum bulunamadı' };

  const res = await userNoteService.remove(userId, id);
  if (!res.error) revalidatePath('/notlar');
  return res;
}
