'use client';

import { useEffect, useRef, useState, useCallback, useSyncExternalStore } from 'react';

/** Adres çubuğu değişmez; useSyncExternalStore'a abone olunacak bir şey yok. */
const noopSubscribe = () => () => {};
import { createClient } from '@supabase/supabase-js';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { PageShell } from '@/components/layout/page-shell';
import { Airplay as PageIcon, Bell, ChartColumn, Check, CircleCheck, CirclePause, Clapperboard, Copy, Crosshair, Flame, Gamepad2, Megaphone, Mic, RectangleHorizontal, Timer, Trophy, X, Zap, type LucideIcon } from 'lucide-react';
import { FilterChip } from '@/components/ui/filter-chip';

// ─────────────────────────────────────────────────────────────────────────────
// Supabase
// ─────────────────────────────────────────────────────────────────────────────
const sb = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
const CHANNEL = 'obs-overlay';

/** Rengin saydam hali (değişkenlerle de çalışır). */
const soft = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
interface LogEntry   { id: string; text: string; ts: number; type: 'info' | 'success' | 'warn'; }
interface ScoreState { team1: string; score1: number; team2: string; score2: number; map: string; visible: boolean; }
interface PresetStep { overlay: string; data: Record<string, unknown>; delay: number; }
interface Preset     { id: string; label: string; desc: string; icon: LucideIcon; color: string; sequence: PresetStep[]; }
interface TeamStanding { team_id: string; team_name: string; logo_url: string | null; rank: number; wins: number; losses: number; points: number; maps_won: number; maps_lost: number; }

// ─────────────────────────────────────────────────────────────────────────────
// CS2 Maps
// ─────────────────────────────────────────────────────────────────────────────
const CS2_MAPS = ['MIRAGE', 'INFERNO', 'DUST2', 'NUKE', 'ANCIENT', 'ANUBIS', 'VERTIGO', 'TRAIN', 'OVERPASS', 'CACHE'];

// ─────────────────────────────────────────────────────────────────────────────
// Preset Scenarios
// ─────────────────────────────────────────────────────────────────────────────
const PRESETS: Preset[] = [
  {
    id: 'match_start', label: 'Maç Başlıyor', desc: 'Geri sayım → skor tabelası', icon: Gamepad2, color: 'var(--color-success)',
    sequence: [
      { overlay: 'countdown', data: { from: 5, text: 'Maç Başlıyor' }, delay: 0 },
    ],
  },
  {
    id: 'clutch', label: 'Clutch Anı', desc: 'Alert + Hype zincirleme', icon: Zap, color: 'var(--color-warning)',
    sequence: [
      { overlay: 'alert', data: { text: 'CLUTCH!', duration: 3 }, delay: 0 },
      { overlay: 'hype',  data: { duration: 3 }, delay: 1400 },
    ],
  },
  {
    id: 'ace', label: 'ACE!', desc: 'Alert + Hype + Clip', icon: Crosshair, color: 'var(--color-error)',
    sequence: [
      { overlay: 'alert', data: { text: 'A C E !', duration: 3 }, delay: 0 },
      { overlay: 'hype',  data: { duration: 3 }, delay: 1200 },
      { overlay: 'clip',  data: { text: 'Clip It!', duration: 3 }, delay: 2000 },
    ],
  },
  {
    id: 'round_win', label: 'Round Kazanıldı', desc: 'Alert bildirimi', icon: CircleCheck, color: 'var(--color-success)',
    sequence: [
      { overlay: 'alert', data: { text: 'ROUND KAZANILDI!', duration: 3 }, delay: 0 },
    ],
  },
  {
    id: 'match_end', label: 'Maç Bitti', desc: 'GG konfeti', icon: Trophy, color: 'var(--color-warning)',
    sequence: [
      { overlay: 'gg', data: { duration: 6 }, delay: 0 },
    ],
  },
  {
    id: 'break', label: 'Mola / BRB', desc: 'Banner + BRB ekranı', icon: CirclePause, color: 'var(--color-text-muted)',
    sequence: [
      { overlay: 'banner', data: { text: 'Kısa bir mola veriyoruz, hemen döneceğiz!', duration: 6 }, delay: 0 },
      { overlay: 'brb',    data: { text: 'Hemen Geri Dönüyorum' }, delay: 800 },
    ],
  },
  {
    id: 'stream_start', label: 'Yayın Açılışı', desc: 'Geri sayım 10sn', icon: Clapperboard, color: 'var(--color-purple)',
    sequence: [
      { overlay: 'countdown', data: { from: 10, text: 'Yayın Başlıyor' }, delay: 0 },
    ],
  },
  {
    id: 'ad_break', label: 'Reklam Arası', desc: '15sn reklam overlay', icon: Megaphone, color: 'var(--color-accent)',
    sequence: [
      { overlay: 'ad', data: { duration: 15, title: 'Arhaval', subtitle: 'İzlediğin için teşekkürler!' }, delay: 0 },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────
export default function OBSPage() {
  const channelRef    = useRef<ReturnType<typeof sb.channel> | null>(null);
  const [ready,       setReady]       = useState(false);
  const [logs,        setLogs]        = useState<LogEntry[]>([]);
  const [activePreset,setActivePreset]= useState<string | null>(null);
  const [activeQuick, setActiveQuick] = useState<string | null>(null);
  const [bannerText,  setBannerText]  = useState('');
  const [popupText,   setPopupText]   = useState('');
  const [alertText,   setAlertText]   = useState('');
  const [lowerName,   setLowerName]   = useState('');
  const [lowerSub,    setLowerSub]    = useState('');
  const [cdText,      setCdText]      = useState('Maç Başlıyor');
  const [cdFrom,      setCdFrom]      = useState(5);
  const [score, setScore] = useState<ScoreState>({
    team1: 'ARHAVAL', score1: 0,
    team2: 'RIVAL',   score2: 0,
    map: 'MIRAGE',    visible: false,
  });
  const [urlCopied,    setUrlCopied]    = useState(false);
  const [standings,    setStandings]    = useState<TeamStanding[]>([]);
  const [tsTeam1Id,    setTsTeam1Id]    = useState('');
  const [tsTeam2Id,    setTsTeam2Id]    = useState('');
  const [tsVisible,    setTsVisible]    = useState(false);
  const [tsLabel,      setTsLabel]      = useState('LİG DURUMU');
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs]);

  const addLog = useCallback((text: string, type: LogEntry['type'] = 'success') => {
    setLogs((p) => [...p.slice(-149), { id: Math.random().toString(36).slice(2), text, ts: Date.now(), type }]);
  }, []);

  // ── Realtime bağlantı ─────────────────────────────────────────────────────
  useEffect(() => {
    const ch = sb.channel(CHANNEL, { config: { broadcast: { self: false } } });
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') { setReady(true);  addLog('Supabase Realtime bağlandı', 'info'); }
      else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') { setReady(false); addLog('Bağlantı kesildi', 'warn'); }
    });
    channelRef.current = ch;
    return () => { ch.unsubscribe(); };
  }, [addLog]);

  // ── Standings fetch ───────────────────────────────────────────────────────
  useEffect(() => {
    async function fetchStandings() {
      const { data: matches } = await sb
        .from('cs2_matches')
        .select('team1_id,team2_id,winner_team_id,team1_maps_won,team2_maps_won')
        .eq('status', 'FINISHED');
      const { data: teams } = await sb.from('cs2_teams').select('id,name,logo_url');
      if (!matches || !teams) return;

      const map: Record<string, { team_id: string; team_name: string; logo_url: string | null; wins: number; losses: number; points: number; maps_won: number; maps_lost: number }> = {};
      for (const t of teams) {
        map[t.id] = { team_id: t.id, team_name: t.name, logo_url: t.logo_url ?? null, wins: 0, losses: 0, points: 0, maps_won: 0, maps_lost: 0 };
      }
      for (const m of matches) {
        const t1 = map[m.team1_id]; const t2 = map[m.team2_id];
        if (!t1 || !t2) continue;
        t1.maps_won += m.team1_maps_won; t1.maps_lost += m.team2_maps_won;
        t2.maps_won += m.team2_maps_won; t2.maps_lost += m.team1_maps_won;
        t1.points   += m.team1_maps_won; t2.points    += m.team2_maps_won;
        if (m.winner_team_id === m.team1_id) { t1.wins++; t2.losses++; }
        else if (m.winner_team_id === m.team2_id) { t2.wins++; t1.losses++; }
      }
      const sorted = Object.values(map)
        .sort((a, b) => b.points - a.points || (b.maps_won - b.maps_lost) - (a.maps_won - a.maps_lost))
        .map((s, i) => ({ ...s, rank: i + 1 }));
      setStandings(sorted);
    }
    fetchStandings();
  }, []);

  // ── Core send ─────────────────────────────────────────────────────────────
  const sendTrigger = useCallback(async (overlay: string, data: Record<string, unknown>) => {
    if (!channelRef.current || !ready) return false;
    await channelRef.current.send({ type: 'broadcast', event: 'trigger', payload: { overlay, data } });
    return true;
  }, [ready]);

  // ── Preset runner ─────────────────────────────────────────────────────────
  const runPreset = useCallback(async (preset: Preset) => {
    if (!ready) return;
    setActivePreset(preset.id);
    addLog(`"${preset.label}" başlatıldı`);
    let cumDelay = 0;
    for (const step of preset.sequence) {
      cumDelay += step.delay;
      const { overlay, data, delay: _d } = step;
      void _d;
      setTimeout(() => sendTrigger(overlay, data), cumDelay);
    }
    setTimeout(() => setActivePreset(null), 2500);
  }, [ready, sendTrigger, addLog]);

  // ── Quick fire ────────────────────────────────────────────────────────────
  const quickFire = useCallback(async (overlay: string, data: Record<string, unknown>, label: string) => {
    const ok = await sendTrigger(overlay, data);
    if (!ok) return;
    addLog(`${label}`);
    setActiveQuick(overlay);
    setTimeout(() => setActiveQuick(null), 1800);
  }, [sendTrigger, addLog]);

  // ── Score helpers ─────────────────────────────────────────────────────────
  const adjustScore = useCallback((team: 1 | 2, delta: number) => {
    setScore((s) => {
      const next = { ...s };
      if (team === 1) next.score1 = Math.max(0, s.score1 + delta);
      else            next.score2 = Math.max(0, s.score2 + delta);
      return next;
    });
  }, []);

  const sendScore = useCallback((s: ScoreState) => {
    sendTrigger('score', { team1: s.team1, score1: s.score1, team2: s.team2, score2: s.score2, map: s.map, duration: 0 });
    addLog(`Skor: ${s.team1} ${s.score1}–${s.score2} ${s.team2} (${s.map})`);
    setScore((prev) => ({ ...prev, visible: true }));
  }, [sendTrigger, addLog]);

  const hideScore = useCallback(() => {
    sendTrigger('score_hide', {});
    addLog('Skor tabelası kapatıldı', 'info');
    setScore((s) => ({ ...s, visible: false }));
  }, [sendTrigger, addLog]);

  // ── Team Stats ────────────────────────────────────────────────────────────
  const sendTeamStats = useCallback(() => {
    const t1 = standings.find(s => s.team_id === tsTeam1Id);
    const t2 = standings.find(s => s.team_id === tsTeam2Id);
    if (!t1 || !t2) return;
    sendTrigger('team_stats', {
      label: tsLabel,
      team1: { name: t1.team_name, rank: t1.rank, wins: t1.wins, losses: t1.losses, points: t1.points, logoUrl: t1.logo_url || null },
      team2: { name: t2.team_name, rank: t2.rank, wins: t2.wins, losses: t2.losses, points: t2.points, logoUrl: t2.logo_url || null },
    });
    addLog(`Lig durumu: ${t1.team_name} vs ${t2.team_name}`);
    setTsVisible(true);
  }, [standings, tsTeam1Id, tsTeam2Id, tsLabel, sendTrigger, addLog]);

  const hideTeamStats = useCallback(() => {
    sendTrigger('team_stats_hide', {});
    addLog('Lig durumu overlay kapatıldı', 'info');
    setTsVisible(false);
  }, [sendTrigger, addLog]);

  // ── Copy OBS URL ──────────────────────────────────────────────────────────
  const copyUrl = () => {
    navigator.clipboard.writeText(obsUrl).then(() => {
      setUrlCopied(true);
      setTimeout(() => setUrlCopied(false), 2000);
    });
  };

  // Sunucuda canlı alan adı, tarayıcıda gerçek adres — hydration uyuşmazlığı olmadan.
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => 'https://yonetim.arhaval.com');
  const obsUrl = `${origin}/obs-overlay/index.html`;

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <PageShell
      icon={PageIcon}
      title="OBS Overlay"
      description="Yayın ekranını buradan yönet"
      actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Kill All — emergency clear */}
            <Button
              onClick={() => { quickFire('kill_all', {}, 'Tüm overlay\'ler temizlendi'); setTsVisible(false); setScore(s => ({ ...s, visible: false })); }}
              disabled={!ready}
              variant="danger" size="xs" type="button"
            >
              <X className="h-3.5 w-3.5" /> Tümünü Kapat
            </Button>
            {/* OBS URL copy */}
            <Button
              onClick={copyUrl}
              variant="secondary" size="xs" type="button"
            >
              {urlCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {urlCopied ? 'Kopyalandı' : 'OBS URL'}
            </Button>
            {/* Status */}
            <div className="surface-control flex items-center gap-2 px-3 py-1.5 transition-all"
              style={{ borderColor: ready ? 'var(--color-success-muted)' : 'var(--color-error-muted)' }}>
              <div className={`w-2 h-2 rounded-full ${ready ? 'bg-[var(--color-success)] ' : 'bg-[var(--color-error)] animate-pulse'}`} />
              <span className="text-xs tabular-nums" style={{ color: ready ? 'var(--color-success)' : 'var(--color-error)' }}>
                {ready ? 'Canlı' : 'Bağlanıyor'}
              </span>
            </div>
          </div>
      }
    >
      <div className="space-y-5">

        {/* ── Hazır Senaryolar ─────────────────────────────────────────────── */}
        <div className="surface-card p-4">
          <p className="text-sm font-medium text-[var(--color-text-primary)] mb-3">
            Hazır Senaryolar
          </p>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {PRESETS.map((preset) => {
              const isActive = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => runPreset(preset)}
                  disabled={!ready}
                  className="surface-control relative flex flex-col gap-1 overflow-hidden p-3 text-left transition hover:border-[var(--color-border-hover)] disabled:opacity-40"
                  style={isActive ? { borderColor: soft(preset.color, 66) } : undefined}
                >
                  {/* Active pulse bar */}
                  {isActive && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 animate-pulse"
                      style={{ background: preset.color }} />
                  )}
                  <div className="flex items-center justify-between">
                    <preset.icon className="h-5 w-5" style={{ color: preset.color }} />
                    {preset.sequence.length > 1 && (
                      <span className="text-[11px] tabular-nums px-1.5 py-0.5 rounded-[var(--radius-sm)]"
                        style={{ background: soft(preset.color, 13), color: preset.color }}>
                        {preset.sequence.length} adım
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[var(--color-text-primary)] leading-tight">{preset.label}</p>
                  <p className="text-xs text-[var(--color-text-muted)] leading-tight">{preset.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Main 3-column ──────────────────────────────────────────────────── */}
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr_320px]">

          {/* ── Col 1: Score + Quick Fire ── */}
          <div className="space-y-4">

            {/* CS2 Score Panel */}
            <div className="surface-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
                <p className="text-sm font-medium text-[var(--color-text-primary)]">Skor Tabelası</p>
                <div className="flex items-center gap-2">
                  <span className={`text-[11px] tabular-nums px-2 py-0.5 rounded-full ${score.visible ? 'bg-[var(--color-success-muted)] text-[var(--color-success)]' : 'bg-[var(--color-border)] text-[var(--color-text-muted)]'}`}>
                    {score.visible ? 'Ekranda' : 'Gizli'}
                  </span>
                </div>
              </div>
              <div className="p-4 space-y-4">
                {/* Map */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--color-text-muted)] w-12">Harita</span>
                  <div className="flex gap-1 flex-wrap">
                    {CS2_MAPS.map((m) => (
                      <FilterChip key={m} active={score.map === m} onClick={() => setScore((s) => ({ ...s, map: m }))}>{m}</FilterChip>
                    ))}
                  </div>
                </div>

                {/* Teams */}
                <div className="grid grid-cols-[1fr_auto_1fr] gap-3 items-center">
                  {/* Team 1 */}
                  <div className="space-y-2">
                    <Input value={score.team1}
                      onChange={(e) => setScore((s) => ({ ...s, team1: e.target.value.toUpperCase() }))}
                      placeholder="TAKIM 1"
                    />
                    <div className="flex items-center gap-2">
                      <Button onClick={() => adjustScore(1, -1)}
                        variant="secondary" size="xs" className="flex-1" type="button">
                        −
                      </Button>
                      <span className="text-4xl font-medium text-[var(--color-error)] tabular-nums w-14 text-center">
                        {score.score1}
                      </span>
                      <Button onClick={() => adjustScore(1, +1)}
                        variant="secondary" size="xs" className="flex-1" type="button">
                        +
                      </Button>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="text-center">
                    <div className="text-2xl font-medium text-[var(--color-text-muted)]">:</div>
                    <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums mt-0.5">{score.map}</div>
                  </div>

                  {/* Team 2 */}
                  <div className="space-y-2">
                    <Input value={score.team2}
                      onChange={(e) => setScore((s) => ({ ...s, team2: e.target.value.toUpperCase() }))}
                      className="text-right"
                      placeholder="TAKIM 2"
                    />
                    <div className="flex items-center gap-2">
                      <Button onClick={() => adjustScore(2, -1)}
                        variant="secondary" size="xs" className="flex-1" type="button">
                        −
                      </Button>
                      <span className="text-4xl font-medium text-[var(--color-info)] tabular-nums w-14 text-center">
                        {score.score2}
                      </span>
                      <Button onClick={() => adjustScore(2, +1)}
                        variant="secondary" size="xs" className="flex-1" type="button">
                        +
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Score Actions */}
                <div className="grid grid-cols-3 gap-2">
                  <Button onClick={() => sendScore(score)} disabled={!ready}
                    variant="default" size="md" type="button">
                    {score.visible ? 'Güncelle' : 'Göster'}
                  </Button>
                  <Button onClick={hideScore} disabled={!ready || !score.visible}
                    variant="secondary" size="md" type="button">
                    Gizle
                  </Button>
                  <Button
                    onClick={() => setScore((s) => ({ ...s, score1: 0, score2: 0 }))}
                    variant="secondary" size="md" type="button">
                    Sıfırla
                  </Button>
                </div>
              </div>
            </div>

            {/* Hızlı Aksiyonlar */}
            <div className="surface-card p-4">
              <p className="text-sm font-medium text-[var(--color-text-primary)] mb-3">Hızlı Aksiyon</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { overlay: 'hype',  label: 'HYPE!',   icon: Flame, color: 'var(--color-warning)' },
                  { overlay: 'clip',  label: 'Clip It!', icon: Clapperboard, color: 'var(--color-purple)' },
                  { overlay: 'gg',    label: 'GG!',      icon: Trophy, color: 'var(--color-success)' },
                  { overlay: 'brb',   label: 'BRB',      icon: CirclePause, color: 'var(--color-text-muted)' },
                ].map((q) => {
                  const isActive = activeQuick === q.overlay;
                  return (
                    <Button key={q.overlay}
                      onClick={() => quickFire(q.overlay, {}, `${q.label} tetiklendi`)}
                      disabled={!ready}
                      variant="secondary" size="sm" type="button"
                    >
                      {isActive ? <Check className="h-4 w-4 text-[var(--color-success)]" /> : <q.icon className="h-4 w-4" />}
                      {q.label}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Col 2: Metin Overlayleri ── */}
          <div className="space-y-3">

            {/* Lower Third */}
            <div className="surface-card p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-[var(--color-text-muted)]" />
                <p className="text-sm font-medium text-[var(--color-text-primary)]">Lower Third</p>
                <span className="text-[11px] tabular-nums text-[var(--color-text-muted)] ml-auto">lower</span>
              </div>
              <Input value={lowerName} onChange={(e) => setLowerName(e.target.value)}
                placeholder="İsim (örn: Arhaval)"
                onKeyDown={(e) => e.key === 'Enter' && quickFire('lower', { name: lowerName, sub: lowerSub, tag: 'ARHAVAL', duration: 6 }, `Lower: ${lowerName}`)}
              />
              <Input value={lowerSub} onChange={(e) => setLowerSub(e.target.value)}
                placeholder="Alt başlık (örn: CS2 · Hafta 9)"
                onKeyDown={(e) => e.key === 'Enter' && quickFire('lower', { name: lowerName, sub: lowerSub, tag: 'ARHAVAL', duration: 6 }, `Lower: ${lowerName}`)}
              />
              <Button onClick={() => quickFire('lower', { name: lowerName, sub: lowerSub, tag: 'ARHAVAL', duration: 6 }, `Lower: ${lowerName}`)}
                disabled={!ready || !lowerName}
                variant="secondary" size="sm" className="w-full" type="button">
                Ekrana Gönder
              </Button>
            </div>

            {/* Alert */}
            <div className="surface-card p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-[var(--color-text-muted)]" />
                <p className="text-sm font-medium text-[var(--color-text-primary)]">Merkez Alert</p>
                <span className="text-[11px] tabular-nums text-[var(--color-text-muted)] ml-auto">alert</span>
              </div>
              <Input value={alertText} onChange={(e) => setAlertText(e.target.value)}
                placeholder="Alert metni (BÜYÜK harf önerilir)"
                onKeyDown={(e) => e.key === 'Enter' && quickFire('alert', { text: alertText, duration: 4 }, `Alert: ${alertText}`)}
              />
              <div className="grid grid-cols-3 gap-2">
                {['CLUTCH!', 'ROUND!', 'NICE SHOT!'].map((t) => (
                  <Button key={t} onClick={() => { setAlertText(t); quickFire('alert', { text: t, duration: 4 }, `Alert: ${t}`); }}
                    disabled={!ready}
                    variant="secondary" size="xs" type="button">
                    {t}
                  </Button>
                ))}
              </div>
              <Button onClick={() => quickFire('alert', { text: alertText, duration: 4 }, `Alert: ${alertText}`)}
                disabled={!ready || !alertText}
                variant="secondary" size="sm" className="w-full" type="button">
                Gönder
              </Button>
            </div>

            {/* Banner */}
            <div className="surface-card p-4 space-y-3">
              <div className="flex items-center gap-2">
                <RectangleHorizontal className="h-4 w-4 text-[var(--color-text-muted)]" />
                <p className="text-sm font-medium text-[var(--color-text-primary)]">Alt Banner</p>
                <span className="text-[11px] tabular-nums text-[var(--color-text-muted)] ml-auto">banner</span>
              </div>
              <Input value={bannerText} onChange={(e) => setBannerText(e.target.value)}
                placeholder="Banner metni..."
                onKeyDown={(e) => e.key === 'Enter' && quickFire('banner', { text: bannerText, duration: 8 }, `Banner: ${bannerText}`)}
              />
              <div className="grid grid-cols-2 gap-2">
                {['Arhaval ile CS2 izliyorsunuz!', 'Discord: discord.gg/arhaval'].map((t) => (
                  <Button key={t} onClick={() => { setBannerText(t); quickFire('banner', { text: t, duration: 8 }, `Banner: ${t}`); }}
                    disabled={!ready}
                    variant="secondary" size="xs" type="button" className="min-w-0">
                    <span className="truncate">{t}</span>
                  </Button>
                ))}
              </div>
              <Button onClick={() => quickFire('banner', { text: bannerText, duration: 8 }, `Banner: ${bannerText}`)}
                disabled={!ready || !bannerText}
                variant="secondary" size="sm" className="w-full" type="button">
                Gönder
              </Button>
            </div>

            {/* Popup */}
            <div className="surface-card p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--color-text-muted)]" />
                <p className="text-sm font-medium text-[var(--color-text-primary)]">Köşe Pop-up</p>
                <span className="text-[11px] tabular-nums text-[var(--color-text-muted)] ml-auto">popup</span>
              </div>
              <Input value={popupText} onChange={(e) => setPopupText(e.target.value)}
                placeholder="Pop-up metni..."
                onKeyDown={(e) => e.key === 'Enter' && quickFire('popup', { text: popupText, title: 'BİLDİRİM', duration: 6 }, `Popup: ${popupText}`)}
              />
              <Button onClick={() => quickFire('popup', { text: popupText, title: 'BİLDİRİM', duration: 6 }, `Popup: ${popupText}`)}
                disabled={!ready || !popupText}
                variant="secondary" size="sm" className="w-full" type="button">
                Gönder
              </Button>
            </div>

            {/* Countdown */}
            <div className="surface-card p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 text-[var(--color-text-muted)]" />
                <p className="text-sm font-medium text-[var(--color-text-primary)]">Geri Sayım</p>
                <span className="text-[11px] tabular-nums text-[var(--color-text-muted)] ml-auto">countdown</span>
              </div>
              <div className="flex gap-2">
                <Input value={cdText} onChange={(e) => setCdText(e.target.value)}
                  placeholder="Başlık"
                  className="flex-1"
                />
                <Select value={cdFrom} onChange={(e) => setCdFrom(Number(e.target.value))}
                  className="w-auto">
                  {[3, 5, 10, 15, 30].map((n) => <option key={n} value={n}>{n}sn</option>)}
                </Select>
              </div>
              <Button onClick={() => quickFire('countdown', { from: cdFrom, text: cdText }, `Geri sayım ${cdFrom}sn`)}
                disabled={!ready}
                variant="secondary" size="sm" className="w-full" type="button">
                Başlat
              </Button>
            </div>
          </div>

          {/* ── Col 3: Log ── */}
          <div className="space-y-3">
            <div className="surface-card flex flex-col" style={{ height: '780px' }}>
              <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
                <p className="text-sm font-medium text-[var(--color-text-primary)]">Canlı Log</p>
                <Button onClick={() => setLogs([])}
                  variant="secondary" size="sm" type="button">
                  Temizle
                </Button>
              </div>
              <div ref={logRef} className="flex-1 overflow-y-auto p-3 space-y-1.5">
                {logs.length === 0 && (
                  <p className="text-[11px] text-[var(--color-text-muted)] text-center mt-16 tabular-nums">
                    — log boş —
                  </p>
                )}
                {logs.map((l) => (
                  <div key={l.id} className="flex gap-2 items-start text-[11px]">
                    <span className="text-[var(--color-text-muted)] shrink-0 tabular-nums pt-px">
                      {new Date(l.ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                    <span className={
                      l.type === 'warn' ? 'text-[var(--color-warning)]' :
                      l.type === 'info' ? 'text-[var(--color-info)]' :
                      'text-[var(--color-text-secondary)]'
                    }>{l.text}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* OBS URL Box */}
            <div className="surface-card p-3 space-y-2">
              <p className="text-sm font-medium text-[var(--color-text-primary)]">OBS Browser Source URL</p>
              <div className="bg-[var(--color-surface-sunken)] border border-[var(--color-border)] rounded-[var(--radius-sm)] p-2 flex items-center gap-2">
                <code className="text-xs text-[var(--color-success)] flex-1 break-all tabular-nums">{obsUrl}</code>
                <Button onClick={copyUrl}
                  variant="secondary" size="icon-sm" className="shrink-0" type="button">
                  {urlCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
              <p className="text-xs text-[var(--color-text-muted)]">1920×1080 · Şeffaf arka plan · Custom CSS boş</p>
            </div>
          </div>

        </div>

        {/* ── Lig Durumu Overlay ───────────────────────────────────────────────── */}
        <div className="surface-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ChartColumn className="h-4 w-4 text-[var(--color-text-muted)]" />
              <p className="text-sm font-medium text-[var(--color-text-primary)]">Lig Durumu Overlay</p>
              <span className={`text-[11px] tabular-nums px-2 py-0.5 rounded-full ${tsVisible ? 'bg-[var(--color-success-muted)] text-[var(--color-success)]' : 'bg-[var(--color-border)] text-[var(--color-text-muted)]'}`}>
                {tsVisible ? 'Ekranda' : 'Gizli'}
              </span>
            </div>
            <span className="text-[11px] tabular-nums text-[var(--color-text-muted)]">team_stats</span>
          </div>

          <div className="grid sm:grid-cols-[1fr_1fr_1fr_auto_auto] gap-3 items-end">
            {/* Team 1 */}
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-text-muted)]">Takım 1</p>
              <Select
                value={tsTeam1Id}
                onChange={(e) => setTsTeam1Id(e.target.value)}
              >
                <option value="">Seç...</option>
                {standings.map(s => (
                  <option key={s.team_id} value={s.team_id}>
                    #{s.rank} {s.team_name} ({s.points}p)
                  </option>
                ))}
              </Select>
            </div>

            {/* Team 2 */}
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-text-muted)]">Takım 2</p>
              <Select
                value={tsTeam2Id}
                onChange={(e) => setTsTeam2Id(e.target.value)}
              >
                <option value="">Seç...</option>
                {standings.map(s => (
                  <option key={s.team_id} value={s.team_id}>
                    #{s.rank} {s.team_name} ({s.points}p)
                  </option>
                ))}
              </Select>
            </div>

            {/* Başlık */}
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-text-muted)]">Başlık</p>
              <Input
                value={tsLabel}
                onChange={(e) => setTsLabel(e.target.value)}
                placeholder="LİG DURUMU"
              />
            </div>

            <Button
              onClick={sendTeamStats}
              disabled={!ready || !tsTeam1Id || !tsTeam2Id}
              variant="default" size="sm" type="button"
            >
              {tsVisible ? 'Güncelle' : 'Göster'}
            </Button>

            <Button
              onClick={hideTeamStats}
              disabled={!ready || !tsVisible}
              variant="secondary" size="sm" type="button"
            >
              Gizle
            </Button>
          </div>

          {/* Mini önizleme */}
          {(tsTeam1Id || tsTeam2Id) && (
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--color-bg-tertiary)]">
              {[tsTeam1Id, tsTeam2Id].map((id, i) => {
                const t = standings.find(s => s.team_id === id);
                if (!t) return (
                  <div key={i} className="bg-[var(--color-surface-sunken)] rounded-[var(--radius-sm)] border border-[var(--color-bg-tertiary)] p-3 flex items-center justify-center">
                    <span className="text-[11px] text-[var(--color-text-muted)]">— seçilmedi —</span>
                  </div>
                );
                return (
                  <div key={i} className="bg-[var(--color-surface-sunken)] rounded-[var(--radius-sm)] border border-[var(--color-bg-tertiary)] p-3 flex items-center gap-3">
                    <span className="text-2xl font-medium text-[var(--color-accent)] tabular-nums w-9 text-center leading-none">#{t.rank}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-[var(--color-text-primary)] truncate">{t.team_name}</p>
                      <p className="text-xs text-[var(--color-text-muted)] tabular-nums mt-0.5">{t.wins}G · {t.losses}M</p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-medium text-[var(--color-accent)] tabular-nums leading-none">{t.points}</p>
                      <p className="text-[11px] text-[var(--color-text-muted)]">puan</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </PageShell>
  );
}
