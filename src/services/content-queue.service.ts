import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { UNSET, countWords, editDue, stageLabel, voiceDue, type ContentStage } from '@/lib/content-board';
import { addDaysISO, todayTR } from '@/lib/utils/dates';
import type { ContentFieldsInput, CreateContentInput } from '@/lib/validations/content';
import {
  toPublicationInput,
  type BoardCard,
  type ContentPlatform,
  type ContentQueueItem,
  type PublicationInput,
  type TextVersion,
} from '@/app/(dashboard)/icerik-plani/content-queue.constants';

export type { ContentPlatform, ContentQueueItem };

/** A content item surfaced on a member's profile, with its current stage. */
export interface AssignedContent extends ContentQueueItem {
  stage_label: string;
}

/** Panonun "Yayınlandı" sütununda kalan son yayınlar; gerisi Arşiv'de. */
const RECENT_PUBLISHED_DAYS = 14;
const RECENT_PUBLISHED_MAX = 10;
export const ARCHIVE_PAGE_SIZE = 20;

/** Veritabanında 20261217_content_board.sql çalıştırılmamışsa Postgres'in verdiği hata. */
const MISSING_COLUMN = /column .* does not exist|Could not find the '.*' column/i;

function toBoardCard({ content_text, description, notes, edit_notes, media_links, ...card }: ContentQueueItem): BoardCard {
  void description; void notes; void edit_notes; void media_links;
  return { ...card, words: countWords(content_text), has_body: Boolean(content_text?.trim()) };
}

/** PostgREST `ilike` deseninde anlamı olan karakterleri temizler. */
const likeTerm = (q: string) => `%${q.replace(/[%_,()\\"*]/g, ' ').trim()}%`;

export const contentQueueService = {
  async getAll(): Promise<ContentQueueItem[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('content_queue')
      .select('*')
      .order('planned_date', { ascending: true, nullsFirst: false });
    if (error) {
      console.error('content_queue getAll error:', error.message);
      return [];
    }
    return (data || []) as ContentQueueItem[];
  },

  /** Pano ve liste: yayınlanmamış bütün kartlar + son yayınlananlar (+ arşivdeki toplam). */
  async getBoard(): Promise<{ cards: BoardCard[]; publishedTotal: number; missingSchema: boolean }> {
    const supabase = await createClient();
    const since = addDaysISO(todayTR(), -RECENT_PUBLISHED_DAYS);
    const [active, recent, total] = await Promise.all([
      supabase.from('content_queue').select('*').neq('stage', 'YAYINLANDI').order('created_at'),
      supabase.from('content_queue').select('*').eq('stage', 'YAYINLANDI').gte('published_date', since)
        .order('published_date', { ascending: false }).limit(RECENT_PUBLISHED_MAX),
      supabase.from('content_queue').select('id', { count: 'exact', head: true }).eq('stage', 'YAYINLANDI'),
    ]);
    if (active.error) {
      if (MISSING_COLUMN.test(active.error.message)) return { cards: [], publishedTotal: 0, missingSchema: true };
      throw new Error(active.error.message);
    }
    const rows = [...(active.data ?? []), ...(recent.data ?? [])] as ContentQueueItem[];
    return { cards: rows.map(toBoardCard), publishedTotal: total.count ?? 0, missingSchema: false };
  },

  /** Yayınlananlar, en yenisi üstte, sunucuda sayfalı. Arama: başlık ya da içerik numarası. */
  async getArchive(input: { page: number; search: string; kind: string; format: string }): Promise<{ cards: BoardCard[]; total: number }> {
    const supabase = await createClient();
    const from = (input.page - 1) * ARCHIVE_PAGE_SIZE;
    let query = supabase.from('content_queue').select('*', { count: 'exact' }).eq('stage', 'YAYINLANDI');
    if (input.format) query = query.eq('content_type', input.format);
    if (input.kind) query = input.kind === UNSET ? query.is('category', null) : query.eq('category', input.kind);
    const search = input.search.trim();
    const no = search.match(/^#?0*(\d{1,6})$/);
    if (no) query = query.eq('content_no', Number(no[1]));
    else if (search) query = query.ilike('title', likeTerm(search));
    const { data, count, error } = await query
      .order('published_date', { ascending: false, nullsFirst: false })
      .order('content_no', { ascending: false })
      .range(from, from + ARCHIVE_PAGE_SIZE - 1);
    if (error?.code === 'PGRST103') return { cards: [], total: 0 }; // son sayfanın ötesi
    if (error) throw new Error(error.message);
    return { cards: ((data ?? []) as ContentQueueItem[]).map(toBoardCard), total: count ?? 0 };
  },

  /**
   * Bir kişinin önündeki içerikler: sesi ondan beklenenler, kurgusu onda olanlar
   * (kurgucu seçilmemişse bütün Editörlerde görünür) ve sorumlusu olduğu kartlar.
   */
  async getAssignedForUser(userId: string, role: string): Promise<AssignedContent[]> {
    const { data } = await createAdminClient()
      .from('content_queue')
      .select('*')
      .neq('status', 'YAYINLANDI')
      .order('planned_date', { ascending: true, nullsFirst: false });
    return ((data ?? []) as ContentQueueItem[])
      .filter((c) => {
        const card = { ...c, has_body: Boolean(c.content_text?.trim()) };
        return (voiceDue(card) && c.voiced_by === userId)
          || (editDue(card) && (c.edited_by === userId || (!c.edited_by && role === 'EDITOR')))
          || c.owner_id === userId;
      })
      .map((c) => ({ ...c, stage_label: c.stage ? stageLabel(c.stage) : 'İçerik' }));
  },

  /**
   * Bir kartın yayın satırlarını güncelle.
   *
   * ÖNEMLİ — neden sil-yeniden-yarat DEĞİL:
   * content_publication_metric_snapshots bu satırlara ON DELETE CASCADE ile
   * bağlı. Eskiden bu fonksiyon kartın bütün satırlarını silip yeniden
   * yaratıyordu; yani ölçüm noktalarını (24 saat / 7 gün / 30 gün) biriktirmek
   * için modalı her açıp kaydedişte o kartın BÜTÜN ölçüm geçmişi siliniyordu.
   * Tam olarak toplanmak istenen veri, toplama hareketiyle yok oluyordu.
   *
   * Artık UNIQUE(content_queue_id, platform) üzerinden upsert yapılıyor: satır
   * kimliği korunur, snapshot'lar bağlı kalır. Yalnızca gerçekten kaldırılan
   * platformların satırı silinir — o platformun geçmişinin gitmesi doğrudur,
   * çünkü artık o yayın yok.
   */
  async savePublications(cardId: string, rows: PublicationInput[]): Promise<{ error?: string }> {
    const admin = createAdminClient();

    // Artık işaretli olmayan platformların satırları (ve geçmişleri) gider.
    const keep = rows.map((r) => r.platform);
    const removal = admin.from('content_publications').delete().eq('content_queue_id', cardId);
    const { error: delError } = keep.length > 0
      ? await removal.not('platform', 'in', `(${keep.join(',')})`)
      : await removal;
    if (delError) return { error: delError.message };
    if (rows.length === 0) return {};

    const now = new Date().toISOString();
    const legacy = rows.map((r) => ({
      content_queue_id: cardId,
      platform: r.platform,
      url: r.url,
      external_id: r.external_id,
      views: r.views,
      likes: r.likes,
      comments: r.comments,
      updated_at: now,
    }));

    const onConflict = 'content_queue_id,platform';
    const { error } = await admin.from('content_publications').upsert(
      legacy.map((base, i) => ({
        ...base,
        impressions: rows[i].impressions ?? null,
        shares: rows[i].shares ?? null,
        saves: rows[i].saves ?? null,
        followers_gained: rows[i].followers_gained ?? null,
        published_at: rows[i].published_at ?? null,
        title: rows[i].title ?? null,
      })),
      { onConflict }
    );
    if (!error) return {};

    // Genişletilmiş metrik kolonları (impressions/shares/saves/...) ancak
    // 20260730_publication_impact_metrics migration'ı uygulandıktan sonra var.
    // Uygulanmadıysa yayın kaydetmeyi tamamen bloke etmek yerine eski şemayla
    // devam et — kullanıcı sayı girmediyse hiçbir veri kaybı olmaz.
    if (!/column .* does not exist|Could not find the '.*' column/i.test(error.message)) {
      return { error: error.message };
    }
    const { error: legacyError } = await admin
      .from('content_publications')
      .upsert(legacy, { onConflict });
    return legacyError ? { error: legacyError.message } : {};
  },

  /**
   * `select('*')` bilinçli: yeni metrik kolonları migration'dan önce yoksa sorgu
   * hata vermek yerine o alanları döndürmez.
   */
  async getPublicationsForCards(cardIds: string[]): Promise<(PublicationInput & { content_queue_id: string })[]> {
    if (cardIds.length === 0) return [];
    const admin = createAdminClient();
    const { data } = await admin
      .from('content_publications')
      .select('*')
      .in('content_queue_id', cardIds);

    // Projeksiyon TEK yerde (toPublicationInput): çağıran taraf alan seçmesin,
    // yoksa yeni bir metrik eklendiğinde orada düşer ve kayıtta silinir.
    return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
      ...toPublicationInput(row),
      content_queue_id: row.content_queue_id as string,
    }));
  },

  /**
   * When a pipeline card is published, copy its script onto the matching
   * video_performance / instagram_media row so it enters the content library
   * automatically (no manual re-paste).
   */
  async linkScriptToContent(publications: PublicationInput[], script: string | null): Promise<void> {
    if (!script || !script.trim()) return;
    const admin = createAdminClient();

    for (const p of publications) {
      if (p.platform === 'YOUTUBE' && p.external_id) {
        await admin.from('video_performance').update({ script }).eq('video_id', p.external_id);
      } else if (p.platform === 'INSTAGRAM' && p.external_id) {
        const { data } = await admin.from('instagram_media').select('media_id, permalink');
        const target = ((data ?? []) as { media_id: string; permalink: string | null }[])
          .find((m) => m.permalink?.includes(p.external_id as string));
        if (target) await admin.from('instagram_media').update({ script }).eq('media_id', target.media_id);
      }
    }
  },

  /**
   * Re-apply every published card's script to its library rows.
   *
   * linkScriptToContent runs at publish time, but a just-uploaded video has no
   * video_performance / instagram_media row yet — the sync hasn't seen it — so
   * the update silently matches nothing and the script never reaches the
   * library. Running this after each sync closes that gap: the card stays the
   * single source of truth and the library copy is derived from it.
   */
  async relinkPublishedScripts(): Promise<{ linked: number }> {
    const admin = createAdminClient();

    const { data: pubs } = await admin
      .from('content_publications')
      .select('platform, external_id, content_queue:content_queue_id(content_text)')
      .not('external_id', 'is', null);

    type Row = {
      platform: string;
      external_id: string;
      content_queue: { content_text: string | null } | null;
    };

    let linked = 0;
    for (const p of (pubs ?? []) as unknown as Row[]) {
      const script = p.content_queue?.content_text;
      if (!script?.trim()) continue;
      await this.linkScriptToContent(
        [{ platform: p.platform, external_id: p.external_id } as PublicationInput],
        script
      );
      linked += 1;
    }
    return { linked };
  },

  async getByIdAdmin(id: string): Promise<ContentQueueItem | null> {
    const admin = createAdminClient();
    const { data } = await admin.from('content_queue').select('*').eq('id', id).maybeSingle();
    return (data as ContentQueueItem) ?? null;
  },

  async getByIdsAdmin(ids: string[]): Promise<ContentQueueItem[]> {
    const { data } = await createAdminClient().from('content_queue').select('*').in('id', ids);
    return (data ?? []) as ContentQueueItem[];
  },

  // Yazma servis anahtarıyla yapılır: yetkiyi queue-actions denetler (rol + iş kimde).

  async create(input: CreateContentInput & { created_by: string; stage: ContentStage; platforms?: string[]; text_updated_by?: string; text_updated_at?: string }): Promise<{ item: ContentQueueItem | null; error?: string }> {
    const { data, error } = await createAdminClient().from('content_queue').insert(input).select().single();
    return error ? { item: null, error: error.message } : { item: data as ContentQueueItem };
  },

  async update(
    id: string,
    patch: ContentFieldsInput & { stage?: ContentStage; published_date?: string; platforms?: string[] }
  ): Promise<{ item: ContentQueueItem | null; error?: string }> {
    const { data, error } = await createAdminClient()
      .from('content_queue')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    return error ? { item: null, error: error.message } : { item: data as ContentQueueItem };
  },

  /** Tek sorguda: ya hepsi taşınır ya hiçbiri. Bu arada ilerlemiş karta dokunmaz. */
  async planShoots(ids: string[], date: string): Promise<{ error?: string }> {
    const { error } = await createAdminClient()
      .from('content_queue')
      .update({ stage: 'CEKIM_PLANLANDI', shoot_date: date, updated_at: new Date().toISOString() })
      .in('id', ids)
      .eq('stage', 'METIN_HAZIR');
    return error ? { error: error.message } : {};
  },

  /**
   * Seslendirme metnini yazar. Yalnızca `baseVersion` hâlâ günceldeyse yazar;
   * arada başka biri kaydettiyse `conflict` döner ve hiçbir şey ezilmez.
   * Önceki metni veritabanı tetikleyicisi sürüm olarak saklar.
   */
  async saveText(input: { id: string; text: string; baseVersion: number; userId: string }): Promise<{ version?: number; conflict?: boolean; error?: string }> {
    const { data, error } = await createAdminClient()
      .from('content_queue')
      .update({ content_text: input.text || null, text_updated_by: input.userId, updated_at: new Date().toISOString() })
      .eq('id', input.id)
      .eq('text_version', input.baseVersion)
      .select('text_version')
      .maybeSingle();
    if (error) return { error: error.message };
    return data ? { version: data.text_version as number } : { conflict: true };
  },

  async getTextVersions(id: string): Promise<TextVersion[]> {
    const { data } = await createAdminClient()
      .from('content_text_versions')
      .select('id, version, content_text, saved_by, created_at')
      .eq('content_queue_id', id)
      .order('version', { ascending: false })
      .limit(50);
    return (data ?? []) as TextVersion[];
  },

  /** Şu anki metni sürüm olarak sabitler (eski sürüme dönmeden önce; hiçbir metin kaybolmasın). */
  async pinCurrentText(card: ContentQueueItem): Promise<{ error?: string }> {
    if (!card.content_text?.trim()) return {};
    const { error } = await createAdminClient().from('content_text_versions').upsert(
      {
        content_queue_id: card.id,
        version: card.text_version,
        content_text: card.content_text,
        saved_by: card.text_updated_by,
        created_at: card.text_updated_at ?? card.updated_at,
      },
      { onConflict: 'content_queue_id,version', ignoreDuplicates: true }
    );
    return error ? { error: error.message } : {};
  },

  async delete(id: string): Promise<{ success: boolean; error?: string }> {
    const { error } = await createAdminClient().from('content_queue').delete().eq('id', id);
    return error ? { success: false, error: error.message } : { success: true };
  },
};
