/**
 * Twitch ve Kick takipçi sayısı — günlük, sunucudan.
 *
 * YouTube ve Instagram kendi entegrasyonlarıyla (youtube-sync) her gün ayın
 * satırına yazılıyor; Twitch ve Kick elle giriliyordu ve Ağustos 2026'dan beri
 * girilmemişti. Bu servis ikisinin takipçi sayısını o ayın
 * social_monthly_metrics satırına yazar (followers_total). Diğer alanlara
 * (izleyici, yayın süresi) dokunmaz — onlar elle girilmeye devam eder.
 *
 *   Twitch: resmî Helix API, uygulama jetonu (client credentials). Kullanıcı
 *           girişi gerekmez; /channels/followers yalnız `total` döndürür.
 *   Kick:   kanalın herkese açık bilgisi (kick.com/api/v1/channels/<slug>).
 *           Resmî değil; Cloudflare zaman zaman keser. Kesilirse o gün
 *           yazılmaz, ertesi gün yeniden denenir.
 *
 * Bir platform düşerse diğeri yine yazılır; sonuç platform başına döner.
 * Çağıran: /api/cron/social-sync (günlük). Haftalık çekim fetchFollowers'ı kullanır.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { currentMonthTR } from '@/lib/utils/dates';

type ChannelPlatform = 'TWITCH' | 'KICK';

export interface ChannelSyncResult {
  platform: ChannelPlatform;
  ok: boolean;
  followers?: number;
  error?: string;
}

/** Kick kanal adı. Twitch'inki TWITCH_CHANNEL_LOGIN'den gelir. */
const KICK_CHANNEL = process.env.KICK_CHANNEL_SLUG ?? 'arhavalcom';
const FETCH_TIMEOUT_MS = 15_000;

async function getJson(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function twitchFollowers(): Promise<number> {
  const id = process.env.TWITCH_CLIENT_ID;
  const secret = process.env.TWITCH_CLIENT_SECRET;
  const login = process.env.TWITCH_CHANNEL_LOGIN;
  if (!id || !secret || !login) throw new Error('TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET / TWITCH_CHANNEL_LOGIN eksik');

  const token = (await getJson('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'client_credentials' }),
  })) as { access_token?: string };
  if (!token.access_token) throw new Error('Twitch jetonu alınamadı');
  const headers = { 'Client-Id': id, Authorization: `Bearer ${token.access_token}` };

  const users = (await getJson(`https://api.twitch.tv/helix/users?login=${encodeURIComponent(login)}`, { headers })) as {
    data?: { id: string }[];
  };
  const broadcasterId = users.data?.[0]?.id;
  if (!broadcasterId) throw new Error(`Twitch kanalı bulunamadı: ${login}`);

  const followers = (await getJson(`https://api.twitch.tv/helix/channels/followers?broadcaster_id=${broadcasterId}`, {
    headers,
  })) as { total?: number };
  if (typeof followers.total !== 'number') throw new Error('Twitch takipçi sayısı okunamadı');
  return followers.total;
}

async function kickFollowers(): Promise<number> {
  // Ölçüldü (30 Kas 2026): tarayıcı User-Agent'ı ya da Accept başlığı gönderilince
  // Cloudflare 403 veriyor; başlıksız istek geçiyor. Takipçi sayısı v1'de
  // `followersCount`, v2'de yok. Başlık EKLEME.
  const data = (await getJson(`https://kick.com/api/v1/channels/${encodeURIComponent(KICK_CHANNEL)}`)) as {
    followersCount?: number;
    followers_count?: number;
  };
  const n = data.followersCount ?? data.followers_count;
  if (typeof n !== 'number') throw new Error('Kick takipçi sayısı okunamadı');
  return n;
}

/** O ayın satırına yalnız takipçi sayısını yazar; satır yoksa açar. */
async function writeFollowers(platform: ChannelPlatform, month: string, followers: number): Promise<void> {
  const admin = createAdminClient();
  const { data: existing, error: readError } = await admin
    .from('social_monthly_metrics')
    .select('id')
    .eq('month', month)
    .eq('platform', platform)
    .maybeSingle();
  if (readError) throw new Error(readError.message);

  const patch = { followers_total: followers, updated_at: new Date().toISOString() };
  const { error } = existing
    ? await admin.from('social_monthly_metrics').update(patch).eq('id', existing.id)
    : await admin.from('social_monthly_metrics').insert({ month, platform, ...patch });
  if (error) throw new Error(error.message);
}

const SOURCES: Record<ChannelPlatform, () => Promise<number>> = {
  TWITCH: twitchFollowers,
  KICK: kickFollowers,
};

export const channelStatsService = {
  /** Anlık takipçi sayısı; yazmaz. Haftalık çekim de bunu kullanır. */
  fetchFollowers(platform: ChannelPlatform): Promise<number> {
    return SOURCES[platform]();
  },

  async syncFollowers(month: string = currentMonthTR()): Promise<ChannelSyncResult[]> {
    const platforms = Object.keys(SOURCES) as ChannelPlatform[];
    return Promise.all(
      platforms.map(async (platform): Promise<ChannelSyncResult> => {
        try {
          const followers = await SOURCES[platform]();
          // Sıfır ya da negatif gelen sayı bozuk yanıttır; elle girilmiş değeri ezmesin.
          if (followers <= 0) throw new Error(`şüpheli takipçi sayısı: ${followers}`);
          await writeFollowers(platform, month, followers);
          return { platform, ok: true, followers };
        } catch (e) {
          return { platform, ok: false, error: e instanceof Error ? e.message : 'bilinmeyen hata' };
        }
      })
    );
  },
};
