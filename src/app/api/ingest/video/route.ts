/**
 * İçerik Stüdyosu'na video önerisi kabul eder (Grok yazar).
 *
 *   POST /api/ingest/video
 *   Authorization: Bearer <INGEST_TOKEN>
 *
 * X Masası'ndan TAMAMEN ayrı: `video_ideas` tablosuna düşer, `ideas`'a
 * dokunmaz, haber bildirimi göndermez, X'in öğrenme verisine girmez.
 *
 * Kayıt kararsız açılır (`decision = NULL`): dışarıdan gelen bir önerinin
 * kendiliğinden üretime girmesi istenmiyor. Karar verilmemiş öneri
 * REDDEDİLMİŞ SAYILMAZ, kendi listesinde bekler.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { denyIngest } from '@/lib/ingest-auth';
import {
  bodyOf,
  duplicateOf,
  ideaWarnings,
  rowFields,
  videoIdeaSchema,
  type ExistingIdea,
  type VideoFormat,
} from '@/lib/ingest/video-ideas';

export const dynamic = 'force-dynamic';

const KAYNAK = 'grok';
/** Çakışan tekil indeksin Postgres kodu. */
const UNIQUE_VIOLATION = '23505';
/** Tekrar kontrolü bu kadar geriye bakar. */
const COMPARE_DAYS = 180;
/** Karşılaştırmaya alınacak en fazla kayıt. */
const COMPARE_MAX = 400;

export async function POST(request: Request) {
  const denied = denyIngest(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Gövde geçerli JSON değil' }, { status: 400 });
  }

  const parsed = videoIdeaSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: 'Geçersiz gövde', details: parsed.error.issues.map((i) => `${i.path.join('.') || 'gövde'}: ${i.message}`) },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const db = createAdminClient();

  // Tekrar kontrolü: başlık, kaynak, olay ve format birlikte.
  const since = new Date(Date.now() - COMPARE_DAYS * 86_400_000).toISOString();
  const { data: eskiler } = await db
    .from('video_ideas')
    .select('id, title, format, summary, hook, story_flow, source_urls')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(COMPARE_MAX);

  const earlier: ExistingIdea[] = (eskiler ?? []).map((r) => ({
    id: r.id as string,
    title: r.title as string,
    format: r.format as VideoFormat,
    body: bodyOf(r as { summary?: string | null; hook?: string | null; story_flow?: string | null }),
    sourceUrls: (r.source_urls as string[] | null) ?? [],
  }));

  const kopya = duplicateOf(
    { title: input.title, format: input.format, body: bodyOf(input), sourceUrls: input.source_urls },
    earlier
  );
  if (kopya) {
    return Response.json({ ok: true, duplicate: true, reason: kopya.reason, id: kopya.id }, { status: 200 });
  }

  const satir = rowFields(input);
  const { data, error } = await db
    .from('video_ideas')
    .insert({ ...satir, source: KAYNAK })
    .select('id, research_key')
    .single();

  if (error) {
    // Aynı başlık + format ikinci kez: Grok'un yeniden denemesi hata değil.
    if (error.code === UNIQUE_VIOLATION) {
      const { data: mevcut } = await db
        .from('video_ideas')
        .select('id')
        .eq('payload_key', satir.payload_key as string)
        .maybeSingle();
      return Response.json({ ok: true, duplicate: true, reason: 'ayni_baslik', id: mevcut?.id ?? null }, { status: 200 });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({
    ok: true,
    id: data.id,
    research_key: data.research_key,
    warnings: ideaWarnings(input),
  });
}
