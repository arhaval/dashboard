/**
 * Kişisel notlar. Her satır bir kişinin kendi notu.
 *
 * Günlük'ten (daily_reports) ayrı: orası ORTAK defter ve her günün satırında
 * gelir/gider rakamı var, bu yüzden yalnız yöneticiye açık. Haber rolünün
 * not tutabilmesi için finansı açmak gerekmesin diye bu tablo kuruldu.
 *
 * Sahiplik SUNUCUDA doğrulanır: silme ve düzenleme her zaman user_id ile
 * birlikte sorgulanır, başkasının notuna kimlik tahmin ederek dokunulamaz.
 */

import { createAdminClient } from '@/lib/supabase/admin';

export interface UserNote {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  /** Yalnız yönetici listesinde dolu: notu kim yazdı. */
  authorName: string | null;
}

/** Bir notun en fazla uzunluğu. */
export const NOTE_MAX = 5000;

export const userNoteService = {
  /** Kişinin kendi notları, yenisi üstte. */
  async listOwn(userId: string): Promise<UserNote[]> {
    const db = createAdminClient();
    const { data } = await db
      .from('user_notes')
      .select('id, body, created_at, updated_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(200);

    return (data ?? []).map((r) => ({
      id: r.id as string,
      body: r.body as string,
      createdAt: r.created_at as string,
      updatedAt: r.updated_at as string,
      authorName: null,
    }));
  },

  /** Yöneticinin gördüğü liste: herkesin notu, yazarıyla. */
  async listAll(): Promise<UserNote[]> {
    const db = createAdminClient();
    const [{ data }, { data: users }] = await Promise.all([
      db
        .from('user_notes')
        .select('id, body, created_at, updated_at, user_id')
        .order('created_at', { ascending: false })
        .limit(200),
      db.from('users').select('id, full_name'),
    ]);

    const adlar = new Map((users ?? []).map((u) => [u.id as string, u.full_name as string]));
    return (data ?? []).map((r) => ({
      id: r.id as string,
      body: r.body as string,
      createdAt: r.created_at as string,
      updatedAt: r.updated_at as string,
      authorName: adlar.get(r.user_id as string) ?? '—',
    }));
  },

  async create(userId: string, body: string): Promise<{ error?: string }> {
    const metin = body.trim();
    if (!metin) return { error: 'Not boş olamaz' };
    if (metin.length > NOTE_MAX) return { error: `Not en fazla ${NOTE_MAX} karakter olabilir` };

    const db = createAdminClient();
    const { error } = await db.from('user_notes').insert({ user_id: userId, body: metin });
    return error ? { error: error.message } : {};
  },

  async update(userId: string, id: string, body: string): Promise<{ error?: string }> {
    const metin = body.trim();
    if (!metin) return { error: 'Not boş olamaz' };
    if (metin.length > NOTE_MAX) return { error: `Not en fazla ${NOTE_MAX} karakter olabilir` };

    const db = createAdminClient();
    // user_id koşulu şart: başkasının notu kimliği bilinse de değişmesin.
    const { data, error } = await db
      .from('user_notes')
      .update({ body: metin, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId)
      .select('id');

    if (error) return { error: error.message };
    if (!data || data.length === 0) return { error: 'Not bulunamadı' };
    return {};
  },

  async remove(userId: string, id: string): Promise<{ error?: string }> {
    const db = createAdminClient();
    const { data, error } = await db
      .from('user_notes')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id');

    if (error) return { error: error.message };
    if (!data || data.length === 0) return { error: 'Not bulunamadı' };
    return {};
  },
};
