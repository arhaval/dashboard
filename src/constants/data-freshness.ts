/**
 * Veri tazeliği — SAF katman (eşikler, sınıflandırma, sıralama).
 *
 * Neden var: YouTube yetkisi 23 gün boyunca kopuk kaldı ve panel o süre boyunca
 * eski sayıları kendinden emin şekilde gösterdi. Twitch/X/TikTok verisi 3 ay
 * önce durdu, kimse fark etmedi. Bayat veriyle çizilmiş güzel bir panel, kötü
 * bir panelden daha tehlikelidir: yanlış olduğu belli olmaz.
 *
 * Buradaki tek ayrım: BAYAT ile KULLANILMIYOR aynı şey değildir.
 * 3 aydır veri girilmemiş Twitch bir arıza değil, takip edilmeyen bir
 * platformdur — alarm vermek yanlış olur, ama sessiz kalmak da yanlış.
 * Bu yüzden IDLE ayrı bir durum: görünür, ama kırmızı değil.
 *
 * NO server imports. Tüm "şimdi" değerleri parametre olarak gelir ki test
 * edilebilsin.
 */

import type { MetricsPlatform } from '@/types';

/** Verisi API'den otomatik gelen platformlar. Geri kalanı elle girilir. */
export const AUTO_PLATFORMS: readonly MetricsPlatform[] = ['YOUTUBE', 'INSTAGRAM'] as const;

export function isAutoPlatform(platform: MetricsPlatform): boolean {
  return AUTO_PLATFORMS.includes(platform);
}

/** Bir ayın gerçekten veri taşıdığını anlamak için bakılan sütunlar. */
export const FRESHNESS_SIGNAL_COLUMNS = [
  'followers_total',
  'subscribers_total',
  'views',
  'video_views',
  'shorts_views',
  'live_views',
  'impressions',
] as const;

export type FreshnessSignalColumn = (typeof FRESHNESS_SIGNAL_COLUMNS)[number];

/** Veri girişi yolu — otomatik mi, elle mi. Etiketler buna göre değişir. */
export type FreshnessMode = 'AUTO' | 'MANUAL';

export type FreshnessSeverity =
  /** Beklenen tazelikte. */
  | 'OK'
  /** Gecikmiş ama hâlâ anlamlı. */
  | 'WARN'
  /** Güvenilmez: bağlantı bozuk ya da çok bayat. */
  | 'ALERT'
  /** Uzun süredir veri yok — takip edilmiyor. Alarm DEĞİL. */
  | 'IDLE';

/** Sıralama ve "en kötü durum" hesabı için ciddiyet sırası. */
export const FRESHNESS_SEVERITY_ORDER: Record<FreshnessSeverity, number> = {
  ALERT: 0,
  WARN: 1,
  OK: 2,
  IDLE: 3,
};

/**
 * Eşikler — TEK YERDE (entegrasyon sağlığı bandı da buradan okur).
 *
 * DİKKAT: eşikler cron sıklığına bağlıdır, yoksa her gün sahte alarm verir.
 * `integration_health` satırlarını yazan tek cron vercel.json'daki
 * `youtube-sync` ve o GÜNDE BİR çalışıyor (06:00). Yani son başarılı
 * senkronizasyonun yaşı normal şartlarda 0 ile 24 saat arasında gezer ve her
 * gün çalıştırmadan hemen önce 24'e değer.
 *
 * Bu yüzden 24 saat bir ALARM DEĞİLDİR — beklenen aralığın kendisidir.
 * Üretim verisinde dört kaynağın dördü de tam 24.0 saatte ve CONNECTED
 * durumdaydı; 24 saatte alarm veren bir eşik her sabah yanar, her sabah yanan
 * bir uyarıyı da kimse okumaz.
 *
 * `metrics-sync` 6 saatte bir çalışıyor ama `force: false` ile: o gün ölçüm
 * zamanı gelmiş yayın yoksa hiç sağlık kaydı yazmaz. Dolayısıyla 6 saatlik
 * aralığa güvenilemez, taban günlük cron'dur.
 */
export const FRESHNESS_THRESHOLDS = {
  /** Beklenen senkronizasyon aralığı — günlük cron. */
  expectedSyncHours: 24,
  /** Bir çalıştırma kaçmış görünüyor (aralık + çalışma süresi/gecikme payı). */
  autoWarnHours: 26,
  /** İki çalıştırma kaçtı — artık kesin bir sorun var. */
  autoAlertHours: 48,
  /**
   * Aylık elle girilen veri: içinde bulunulan ay henüz girilmemiş olabilir,
   * bu normaldir. Bu yüzden uyarı 2 ay geriden başlar.
   */
  manualWarnMonths: 2,
  /** Bu kadar geride = artık takip edilmiyor. */
  manualIdleMonths: 3,
} as const;

export interface PlatformFreshness {
  platform: MetricsPlatform;
  mode: FreshnessMode;
  severity: FreshnessSeverity;
  /** Şeritte görünen kısa etiket: "3 saat", "2 ay", "hiç". */
  age: string;
  /** Tek cümle — neden bu durumda olduğu. Tooltip metni. */
  detail: string;
  /** Kullanıcının elle bir şey yapması gerekiyor mu (yeniden yetkilendirme). */
  needsAction: boolean;
}

// ── Yaş etiketleri ───────────────────────────────────────────────────────────

/** Saat cinsinden yaşı kısa Türkçe etikete çevirir. */
export function humanizeHours(hours: number): string {
  if (!Number.isFinite(hours)) return '—';
  if (hours < 1) return 'az önce';
  if (hours < 24) return `${Math.round(hours)} saat`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} gün`;
  return `${Math.round(days / 30)} ay`;
}

/** Kaç ay geride kaldığını etikete çevirir. 0 = içinde bulunulan ay. */
export function humanizeMonths(monthsBehind: number): string {
  if (monthsBehind <= 0) return 'bu ay';
  if (monthsBehind === 1) return 'geçen ay';
  return `${monthsBehind} ay önce`;
}

function parseMonth(value: string | null): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(value ?? '');
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return { year: Number(m[1]), month };
}

/** 'YYYY-MM' iki ay arasındaki tam ay farkı. Geçersiz girdide null. */
export function monthsBetween(from: string | null, to: string | null): number | null {
  const a = parseMonth(from);
  const b = parseMonth(to);
  if (!a || !b) return null;
  return (b.year - a.year) * 12 + (b.month - a.month);
}

// ── Sınıflandırma ────────────────────────────────────────────────────────────

/**
 * Otomatik platform girdisi.
 *
 * Alan isimleri kasıtlı olarak sade: bu katman `PlatformHealth` tipine bağlı
 * olmasın ki servis katmanı değişince burası kırılmasın.
 */
export interface AutoFreshnessInput {
  platform: MetricsPlatform;
  /** Son BAŞARILI senkronizasyon. null = hiç başarılı olmamış. */
  lastSuccessfulSyncAt: string | null;
  /** Bağlantıda yapısal bir sorun var mı (yetki, yapılandırma). */
  broken: boolean;
  /** Kullanıcının yeniden bağlaması gerekiyor mu. */
  requiresReauthorization: boolean;
}

export function classifyAuto(
  input: AutoFreshnessInput,
  now: Date = new Date()
): PlatformFreshness {
  const { platform, lastSuccessfulSyncAt, broken, requiresReauthorization } = input;
  const base = { platform, mode: 'AUTO' as const };

  if (!lastSuccessfulSyncAt) {
    return {
      ...base,
      severity: 'ALERT',
      age: 'hiç',
      detail: 'Bu platformdan hiç başarılı veri alınmadı.',
      needsAction: requiresReauthorization,
    };
  }

  const hours = (now.getTime() - new Date(lastSuccessfulSyncAt).getTime()) / 3_600_000;
  const age = humanizeHours(hours);

  // Yetki koptuysa yaşın önemi yok: veri gelmiyor ve kendi kendine düzelmez.
  if (requiresReauthorization) {
    return {
      ...base,
      severity: 'ALERT',
      age,
      detail: `Yetki geçersiz — yeniden bağlanmadan düzelmez. Son veri ${age} önce geldi.`,
      needsAction: true,
    };
  }
  if (broken) {
    return {
      ...base,
      severity: 'ALERT',
      age,
      detail: `Bağlantıda sorun var. Son başarılı veri ${age} önce geldi.`,
      needsAction: false,
    };
  }
  if (hours >= FRESHNESS_THRESHOLDS.autoAlertHours) {
    return {
      ...base,
      severity: 'ALERT',
      age,
      detail: `${age} boyunca yeni veri gelmedi. Ekrandaki sayılar o kadar eski.`,
      needsAction: false,
    };
  }
  if (hours >= FRESHNESS_THRESHOLDS.autoWarnHours) {
    return {
      ...base,
      severity: 'WARN',
      age,
      detail: `Veriler ${age} önce tazelendi.`,
      needsAction: false,
    };
  }
  // "Güncel — 1 gün önce" kendi içinde çelişik okunuyordu: günlük cron'da
  // 1 gün beklenen aralıktır, bayatlık değil. Cümle bunu söylemeli.
  return {
    ...base,
    severity: 'OK',
    age,
    detail: `Günlük senkronizasyon çalışıyor. Son veri ${age} önce geldi.`,
    needsAction: false,
  };
}

export interface ManualFreshnessInput {
  platform: MetricsPlatform;
  /** Veri girilmiş EN SON ay ('YYYY-MM'). null = hiç girilmemiş. */
  lastMonthWithData: string | null;
}

export function classifyManual(
  input: ManualFreshnessInput,
  currentMonth: string
): PlatformFreshness {
  const { platform, lastMonthWithData } = input;
  const base = { platform, mode: 'MANUAL' as const, needsAction: false };

  if (!lastMonthWithData) {
    return {
      ...base,
      severity: 'IDLE',
      age: 'hiç',
      detail: 'Bu platform için hiç veri girilmemiş.',
    };
  }

  const behind = monthsBetween(lastMonthWithData, currentMonth);
  if (behind == null) {
    return { ...base, severity: 'IDLE', age: '—', detail: 'Son veri ayı okunamadı.' };
  }

  // Gelecek tarihli veri (saat farkı / elle ileri ay girişi) bayat değildir.
  const months = Math.max(0, behind);

  if (months >= FRESHNESS_THRESHOLDS.manualIdleMonths) {
    // Bu bir arıza değil: elle girilen bir platform terk edilmiş olabilir.
    return {
      ...base,
      severity: 'IDLE',
      age: `${months} ay`,
      detail: `${months} aydır veri girilmemiş — bu platform takip edilmiyor görünüyor.`,
    };
  }
  if (months >= FRESHNESS_THRESHOLDS.manualWarnMonths) {
    return {
      ...base,
      severity: 'WARN',
      age: humanizeMonths(months),
      detail: `En son ${humanizeMonths(months)} veri girilmiş. Elle güncellenmesi gerekiyor.`,
    };
  }
  return {
    ...base,
    severity: 'OK',
    age: humanizeMonths(months),
    detail: `En son ${humanizeMonths(months)} veri girilmiş.`,
  };
}

// ── Sıralama ve özet ─────────────────────────────────────────────────────────

/**
 * Sorunlu olanı öne alır, takip edilmeyenleri sona atar.
 *
 * Grup içindeki sıra korunur (girdi sırası) — böylece şerit her yüklemede
 * yerinden oynamaz, yalnızca durum değişince yeniden dizilir.
 */
export function sortByUrgency(items: PlatformFreshness[]): PlatformFreshness[] {
  return [...items].sort(
    (a, b) => FRESHNESS_SEVERITY_ORDER[a.severity] - FRESHNESS_SEVERITY_ORDER[b.severity]
  );
}

export interface FreshnessSummary {
  /** Takip edilen platformların en kötü durumu. Hepsi IDLE ise IDLE. */
  severity: FreshnessSeverity;
  /** Sorunlu platformlar (ALERT, yoksa WARN). Etiketleri UI basar. */
  offenders: MetricsPlatform[];
  /** Takip edilmediği anlaşılan platformlar. */
  idle: MetricsPlatform[];
  /** İçlerinden biri yeniden yetkilendirme istiyor mu. */
  needsAction: boolean;
}

export function freshnessSummary(items: PlatformFreshness[]): FreshnessSummary {
  const idle = items.filter((i) => i.severity === 'IDLE').map((i) => i.platform);
  const alerts = items.filter((i) => i.severity === 'ALERT');
  const warns = items.filter((i) => i.severity === 'WARN');
  const needsAction = items.some((i) => i.needsAction);

  if (alerts.length > 0) {
    return { severity: 'ALERT', offenders: alerts.map((i) => i.platform), idle, needsAction };
  }
  if (warns.length > 0) {
    return { severity: 'WARN', offenders: warns.map((i) => i.platform), idle, needsAction };
  }
  // Takip edilen hiç platform kalmadıysa "her şey yolunda" demek yanıltıcı olur.
  const tracked = items.length - idle.length;
  return {
    severity: tracked > 0 ? 'OK' : 'IDLE',
    offenders: [],
    idle,
    needsAction,
  };
}
