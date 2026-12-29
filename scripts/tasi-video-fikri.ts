/**
 * TEK SEFERLİK: X Masası'na düşmüş video önerisini İçerik Stüdyosu'na taşır.
 *
 *   pnpm tsx scripts/tasi-video-fikri.ts            # kuru çalıştırma
 *   pnpm tsx scripts/tasi-video-fikri.ts --apply    # uygular
 *
 * Veri kaybı olmaz: `ideas` satırı SİLİNMEZ, yalnız "Girmedik"e düşer
 * (news_decision = 'skip', karar veren boş — insan kararı değil). Grok'un
 * yazdığı tam metin `research_notes`'a olduğu gibi kopyalanır; ayrıştırma
 * yanılsa bile hiçbir cümle kaybolmaz.
 */

import { config } from 'dotenv';
config({ path: '.env.local' });
import { createAdminClient } from '@/lib/supabase/admin';

const ID = 'de1ef639-4746-4089-9520-10437687809e';
const apply = process.argv.includes('--apply');

/** Başlıktaki "[REELS] Bugün bunu çek: " kalıbını atar. */
const temizBaslik = (t: string) => t.replace(/^\s*\[[^\]]+\]\s*/, '').replace(/^Bugün bunu çek:\s*/i, '').trim();

/**
 * Metinden "Etiket:" ile başlayan paragrafı çeker.
 *
 * Boş satırla bölünür, regex'in `$`'ıyla değil: `m` bayrağında `$` HER
 * satırın sonunda eşleşiyor, çok satırlı "Akış" bölümünün yalnız ilk satırı
 * geliyordu.
 */
function bolum(text: string, etiket: string): string | null {
  const blok = text.split(/\n\s*\n/).find((b) => new RegExp(`^${etiket}:?\\s`, 'i').test(b.trim()));
  if (!blok) return null;
  const govde = blok.trim().replace(new RegExp(`^${etiket}:?\\s*`, 'i'), '').trim();
  return govde || null;
}

async function main() {
  const db = createAdminClient();
  const { data: kayit, error } = await db.from('ideas').select('*').eq('id', ID).maybeSingle();
  if (error || !kayit) { console.error('Kayıt okunamadı:', error?.message ?? 'yok'); process.exit(1); }

  const taslak = String(kayit.draft_text ?? '');
  const urls = [...taslak.matchAll(/https?:\/\/[^\s)]+/g)].map((m) => m[0].replace(/[.,]+$/, ''));
  const kaynaklar = [...new Set([String(kayit.source_url ?? ''), ...urls.filter((u) => u.includes('hltv.org'))])].filter(Boolean);
  const goruntuler = [...new Set(urls.filter((u) => u.includes('youtube.com') || u.includes('youtu.be')))];

  const zamanKodlari = [...taslak.matchAll(/^\s*-\s*(.+?):\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*$/gm)]
    .map((m) => ({ url: goruntuler[0] ?? undefined, at: m[2], note: m[1].trim() }));

  const sure = taslak.match(/(\d{2,3})\s*-\s*(\d{2,3})\s*saniye/);
  const zorlukMetni = bolum(taslak, 'Çekim zorluğu') ?? '';
  const zorluk = /orta/i.test(zorlukMetni) ? 'ORTA' : /yüksek/i.test(zorlukMetni) ? 'YUKSEK' : /düşük/i.test(zorlukMetni) ? 'DUSUK' : null;
  const teyit = /Teyit durumu:\s*DOĞRULANDI/i.test(taslak) ? 'DOGRULANDI'
    : /Teyit durumu:\s*KISMEN/i.test(taslak) ? 'KISMEN' : null;

  const satir = {
    title: temizBaslik(String(kayit.title)),
    format: 'REELS',
    category: 'HIKAYE',
    summary: bolum(taslak, 'Konu'),
    hook: bolum(taslak, 'İlk 3 saniye açılışı'),
    story_flow: bolum(taslak, 'Akış'),
    // Grok'un yazdığının TAMAMI: ayrıştırmanın kaçırdığı hiçbir cümle kaybolmasın.
    research_notes: taslak,
    source_urls: kaynaklar,
    footage_urls: goruntuler,
    footage_timecodes: zamanKodlari,
    verification: teyit,
    // Taslakta ayrı bir "Türk CS bağlantısı" bölümü yok; aynı metni iki
    // kolona kopyalamak yerine boş bırakılıyor. Bağlantı zaten players /
    // teams alanlarında duruyor, Grok bundan sonra alanı ayrıca gönderecek.
    turkish_link: null,
    why_watch: bolum(taslak, 'Neden Arhaval için değerli'),
    est_seconds_min: sure ? Number(sure[1]) : null,
    est_seconds_max: sure ? Number(sure[2]) : null,
    difficulty: zorluk,
    timeliness: 'ZAMANSIZ',
    players: ['XANTARES', 'MAJ3R', 'Calyx', 'paz', 'ngiN'].filter((p) => taslak.includes(p)),
    teams: ['Space Soldiers', 'fnatic'].filter((t) => taslak.includes(t)),
    source: 'grok',
    payload_key: `REELS|${temizBaslik(String(kayit.title)).toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ')}`,
    created_at: kayit.created_at,
  };

  console.log(JSON.stringify({ ...satir, research_notes: `<${taslak.length} karakter, tamamı>` }, null, 1));
  console.log(`\nkaynak: ${kaynaklar.length} | görüntü: ${goruntuler.length} | zaman kodu: ${zamanKodlari.length}`);

  if (!apply) { console.log('\nKURU ÇALIŞTIRMA — hiçbir şey yazılmadı. Uygulamak için --apply'); return; }

  const { data: yeni, error: ekleHata } = await db.from('video_ideas').insert(satir).select('id').single();
  if (ekleHata) { console.error('Yazılamadı:', ekleHata.message); process.exit(1); }

  const { error: dusurHata } = await db.from('ideas')
    .update({ news_decision: 'skip', news_decided_at: new Date().toISOString(), news_decided_by: null })
    .eq('id', ID);
  if (dusurHata) { console.error('ideas satırı düşürülemedi:', dusurHata.message); process.exit(1); }

  console.log(`\nTaşındı. video_ideas.id = ${yeni.id}`);
  console.log('ideas satırı duruyor, yalnız "Girmedik"e düştü.');
}

main();
