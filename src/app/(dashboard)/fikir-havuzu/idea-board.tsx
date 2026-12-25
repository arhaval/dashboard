'use client';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { Lightbulb, Plus, ThumbsUp, ThumbsDown, HelpCircle, Sparkles, Trash2, ArrowRight, Users, X, Check, Pencil, Archive, ArchiveRestore, Magnet, ExternalLink } from 'lucide-react';
import { Button, buttonClass } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  CATEGORY_META, CATEGORY_OPTIONS, VOTE_META, STATUS_META, STATUS_FILTERS,
  SUGGEST_PLATFORM_OPTIONS, SUGGEST_PLATFORM_LABELS, SUGGEST_FORMATS,
  HOOK_TYPES, HOOK_TYPE_LABELS, HOOK_FILTER_NONE, WHY_IT_WORKS_MAX, matchesHookFilter,
  type IdeaDTO, type IdeaCategory, type VoteType, type IdeaStatus, type HookFilter, type HookType,
} from './idea.constants';
import { PLATFORM_LABELS, PLATFORM_COLORS, type ContentPlatform } from '../icerik-plani/content-queue.constants';
import { LABEL_META } from '../icerik-performansi/perf.constants';
import { createIdea, updateIdea, voteIdea, deleteIdea, rejectIdea, approveIdea, evaluateIdea, archiveIdea } from './actions';
import { Textarea } from '@/components/ui/textarea';
import { Dialog } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { FilterChip } from '@/components/ui/filter-chip';
import { cn, hostOf } from '@/lib/utils';
import { PageAction } from '@/components/layout/page-action';

const VOTE_BUTTONS: { type: VoteType; icon: typeof ThumbsUp }[] = [
  { type: 'UP', icon: ThumbsUp },
  { type: 'DOWN', icon: ThumbsDown },
  { type: 'UNSURE', icon: HelpCircle },
];


function fmtViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}B`;
  return String(n);
}

function countFor(idea: IdeaDTO, type: VoteType): number {
  return type === 'UP' ? idea.counts.up : type === 'DOWN' ? idea.counts.down : idea.counts.unsure;
}

// ── Idea form (add + edit) ───────────────────────────────────────────────────

function IdeaFormModal({ idea, onClose }: { idea?: IdeaDTO | null; onClose: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, start] = useActionTransition();
  const editing = Boolean(idea);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const res = idea ? await updateIdea(idea.id, fd) : await createIdea(fd);
      if (res.error) setError(res.error);
      else { onClose(); router.refresh(); }
    });
  }

  const labelCls = 'mb-1 block text-xs font-medium';

  return (
    <Dialog open onClose={() => !isPending && onClose()} title={editing ? 'Fikri Düzenle' : 'Yeni Fikir'}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className={`${labelCls} text-[var(--color-text-muted)]`}>Başlık <span className="text-[var(--color-error)]">*</span></label>
          <Input name="title" defaultValue={idea?.title ?? ''} placeholder="örn. MAJ3R belgeseli 2. bölüm" required />
        </div>
        <div>
          <label className={`${labelCls} text-[var(--color-text-muted)]`}>Özet / Metin</label>
          <Textarea name="summary" rows={8} defaultValue={idea?.summary ?? ''} placeholder="Fikri özetle ya da tam metni yaz..."
          />
          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">Tek cümle de olur, detaylı senaryo da — sınır yok.</p>
        </div>
        <div>
          <label className={`${labelCls} text-[var(--color-text-muted)]`}>Kategori</label>
          <Select name="category" defaultValue={idea?.category ?? 'CONTENT'}>
            {CATEGORY_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
        </div>
        <div>
          <label className={`${labelCls} text-[var(--color-text-muted)]`}>Kanca tipi <span className="text-[var(--color-text-muted)]">(opsiyonel)</span></label>
          <Select name="hook_type" defaultValue={idea?.hook_type ?? ''}>
            <option value="">Seçilmedi</option>
            {HOOK_TYPES.map((h) => <option key={h} value={h}>{HOOK_TYPE_LABELS[h]}</option>)}
          </Select>
        </div>
        <div>
          <label className={`${labelCls} text-[var(--color-text-muted)]`}>Neden tutar <span className="text-[var(--color-text-muted)]">(opsiyonel, tek satır)</span></label>
          <Input name="why_it_works" defaultValue={idea?.why_it_works ?? ''} maxLength={WHY_IT_WORKS_MAX}
            placeholder="örn. herkes o finali hatırlıyor ama perde arkasını kimse bilmiyor" />
        </div>

        <div className="rounded-[var(--radius-sm)] p-3 bg-[var(--color-bg-tertiary)]">
          <p className="mb-2 text-xs font-medium text-[var(--color-text-secondary)]">Önerilen Format / Platform <span className="text-[var(--color-text-muted)]">(opsiyonel)</span></p>
          <div className="mb-2 flex flex-wrap gap-2">
            {SUGGEST_PLATFORM_OPTIONS.map((p) => (
              <label key={p.value} className="surface-control flex cursor-pointer items-center gap-1.5 px-2.5 py-2 text-xs text-[var(--color-text-primary)]"
              >
                <input type="checkbox" name="suggested_platforms" value={p.value} defaultChecked={idea?.suggested_platforms.includes(p.value) ?? false} /> {p.label}
              </label>
            ))}
          </div>
          <Select name="suggested_format" defaultValue={idea?.suggested_format ?? ''}>
            <option value="">Format önerme</option>
            {SUGGEST_FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
          </Select>
        </div>

        <p className="text-[11px] text-[var(--color-text-muted)]">
          {editing
            ? 'Başlığı ya da metni değiştirirsen mevcut AI değerlendirmesi silinir, yeniden çalıştırılabilir.'
            : 'Fikri kimin yazdığını yalnızca admin görür.'}
        </p>
        {error && <p className="text-sm text-[var(--color-error)]">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isPending}>İptal</Button>
          <Button type="submit" disabled={isPending}>{isPending ? 'Kaydediliyor…' : editing ? 'Kaydet' : 'Havuza Ekle'}</Button>
        </div>
      </form>
    </Dialog>
  );
}

// ── Vote selector — big, obvious, one tap ────────────────────────────────────

function VoteSelector({ idea, disabled, onVote }: { idea: IdeaDTO; disabled: boolean; onVote: (v: VoteType) => void }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-[var(--color-text-muted)]">
        Oyunu ver
      </p>
      <div className="grid grid-cols-3 gap-2">
        {VOTE_BUTTONS.map(({ type, icon: Icon }) => {
          const active = idea.my_vote === type;
          const m = VOTE_META[type];
          return (
            <button
              key={type}
              onClick={() => onVote(type)}
              disabled={disabled}
              aria-pressed={active}
              className={cn(
                'relative flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] px-2 py-3 text-xs font-medium transition disabled:opacity-50',
                active ? 'surface-metal font-semibold' : 'surface-control text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]'
              )}
            >
              {active && <Check className="absolute right-2 top-2 h-3.5 w-3.5" />}
              <Icon className="h-5 w-5" />
              <span className="text-center leading-tight">{m.label}</span>
              <span className="text-[11px]" style={{ opacity: 0.85 }}>{countFor(idea, type)}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
        {idea.my_vote
          ? `Senin oyun: ${VOTE_META[idea.my_vote].label} — değiştirmek için başka bir seçeneğe bas.`
          : 'Henüz oy vermedin. Bir seçeneğe bas.'}
      </p>
    </div>
  );
}

// ── Kanca tipi etiketi ───────────────────────────────────────────────────────
// Kategori etiketinden ayrışsın diye nötr zemin + ikon; kategori renkleri
// (turuncu/mavi/yeşil) zaten kullanılıyor.

function HookBadge({ hook, size = 'sm' }: { hook: HookType; size?: 'sm' | 'md' }) {
  const cls = size === 'md' ? 'px-2.5 py-1 text-[11px]' : 'px-2 py-0.5 text-[11px]';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold ${cls} bg-[var(--color-bg-tertiary)] text-[var(--color-text-primary)]`}
      title="Kanca tipi"
    >
      <Magnet className={size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
      {HOOK_TYPE_LABELS[hook]}
    </span>
  );
}

// ── Compact card ─────────────────────────────────────────────────────────────

function IdeaCard({ idea, onOpen }: { idea: IdeaDTO; onOpen: () => void }) {
  const cat = CATEGORY_META[idea.category];
  return (
    <button
      onClick={onOpen}
      className="surface-card flex w-full flex-col gap-2 p-3 text-left transition-shadow"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: cat.bg, color: cat.color }}>{cat.label}</span>
        {idea.hook_type && <HookBadge hook={idea.hook_type} />}
        {idea.source === 'grok' && <Badge tone="info" size="sm">Grok</Badge>}
        {idea.is_mine && (
          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]">senin</span>
        )}
        {idea.status !== 'OPEN' && (
          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: STATUS_META[idea.status].bg, color: STATUS_META[idea.status].color }}>{STATUS_META[idea.status].label}</span>
        )}
        {idea.outcome?.label ? (
          <span className="ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold"
            style={{ backgroundColor: LABEL_META[idea.outcome.label].bg, color: LABEL_META[idea.outcome.label].color }}>
            {LABEL_META[idea.outcome.label].text}
          </span>
        ) : idea.outcome && idea.outcome.total_views > 0 ? (
          <span className="ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]">
            {fmtViews(idea.outcome.total_views)}
          </span>
        ) : idea.ai_score != null ? (
          <span className="ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold bg-[var(--color-accent-muted)] text-[var(--color-accent)]">%{idea.ai_score}</span>
        ) : null}
      </div>

      <h3 className="line-clamp-2 text-sm font-medium leading-snug text-[var(--color-text-primary)]">{idea.title}</h3>

      <div className="mt-auto flex items-center gap-1.5 border-t pt-2 border-[var(--color-border)]">
        {VOTE_BUTTONS.map(({ type, icon: Icon }) => {
          const active = idea.my_vote === type;
          const m = VOTE_META[type];
          return (
            <span key={type} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
              style={active
                ? { backgroundColor: m.bg, color: m.color, border: `1px solid ${m.color}` }
                : { color: 'var(--color-text-muted)' }}>
              <Icon className="h-3.5 w-3.5" />
              <span className="tabular-nums">{countFor(idea, type)}</span>
            </span>
          );
        })}
        <span className="ml-auto text-[11px] font-medium text-[var(--color-text-secondary)]">Detay →</span>
      </div>
    </button>
  );
}

// ── Detail sheet: full text + AI + voting + admin decision ───────────────────

function IdeaDetail({ idea, isAdmin, commentsEnabled, onClose, onEdit }: {
  idea: IdeaDTO; isAdmin: boolean; commentsEnabled: boolean; onClose: () => void;
  onEdit: (idea: IdeaDTO) => void;
}) {
  const router = useRouter();
  const [isPending, start] = useActionTransition();
  const [comment, setComment] = useState<string | null>(idea.ai_comment);
  const [score, setScore] = useState<number | null>(idea.ai_score);
  const [error, setError] = useState<string | null>(null);
  const [showVoters, setShowVoters] = useState(false);
  const cat = CATEGORY_META[idea.category];

  function run(fn: () => Promise<{ error?: string }>) {
    setError(null);
    start(async () => { const r = await fn(); if (r.error) setError(r.error); else router.refresh(); });
  }

  function handleEvaluate() {
    setError(null);
    start(async () => {
      const r = await evaluateIdea(idea.id);
      if (r.error) setError(r.error);
      else { if (r.comment) setComment(r.comment); if (r.score !== undefined) setScore(r.score ?? null); }
    });
  }

  return (
    <Dialog open onClose={onClose} title={idea.title}>
      {/* head */}
      <div className="mb-3 flex items-start gap-2">
        <div className="flex flex-1 flex-wrap items-center gap-1.5">
          <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ backgroundColor: cat.bg, color: cat.color }}>{cat.label}</span>
          {idea.hook_type && <HookBadge hook={idea.hook_type} size="md" />}
          {idea.source === 'grok' && <Badge tone="info">Grok</Badge>}
          {idea.status !== 'OPEN' && (
            <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ backgroundColor: STATUS_META[idea.status].bg, color: STATUS_META[idea.status].color }}>{STATUS_META[idea.status].label}</span>
          )}
          {/* Dış akışın yazarı yok; rozet zaten "Grok" diyor, "Yazan: —" eksik
              veri gibi okunuyordu. */}
          {isAdmin && idea.author_name && !idea.source && (
            <span className="text-[11px] text-[var(--color-text-muted)]">Yazan: {idea.author_name}</span>
          )}
        </div>
        {(isAdmin || idea.is_mine) && idea.status === 'OPEN' && (
          <Button onClick={() => onEdit(idea)} variant="ghost" size="icon-sm" type="button"  aria-label="Düzenle" title="Düzenle">
            <Pencil className="h-4 w-4" />
          </Button>
        )}
      </div>

      <h2 className="text-lg font-medium leading-snug text-[var(--color-text-primary)]">{idea.title}</h2>

      {idea.summary && (
        <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--color-text-secondary)]">{idea.summary}</p>
      )}

      {idea.why_it_works && (
        <p className="mt-3 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
          <span className="mr-1.5 text-xs font-medium text-[var(--color-text-muted)]">Neden tutar</span>
          {idea.why_it_works}
        </p>
      )}

      {/* Dış akıştan gelen haber: kaynağı okumadan fikri değerlendiremezsin. */}
      {idea.source_url && (
        <p className="mt-3 text-[13px]">
          <span className="mr-1.5 text-xs font-medium text-[var(--color-text-muted)]">Kaynak</span>
          <a
            href={idea.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 break-all text-[var(--color-text-primary)] underline underline-offset-2"
          >
            {hostOf(idea.source_url)}
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
          </a>
        </p>
      )}

      {idea.draft_text && (
        <div className="mt-3">
          <p className="mb-1 text-xs font-medium text-[var(--color-text-muted)]">Gelen taslak</p>
          <p className="surface-control whitespace-pre-wrap rounded-[var(--radius-md)] p-3 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
            {idea.draft_text}
          </p>
        </div>
      )}

      {/* Real outcome across every platform this idea's content went out on */}
      {idea.outcome && (
        <div
          className="mt-4 rounded-[var(--radius-md)] p-3"
          style={idea.outcome.label
            ? { backgroundColor: LABEL_META[idea.outcome.label].bg, border: `1px solid ${LABEL_META[idea.outcome.label].color}` }
            : { backgroundColor: 'var(--color-bg-tertiary)', border: '1px solid var(--color-border)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            {idea.outcome.label && (
              <span className="text-[11px] font-semibold" style={{ color: LABEL_META[idea.outcome.label].color }}>
                {LABEL_META[idea.outcome.label].text}
              </span>
            )}
            {idea.outcome.total_views > 0 && (
              <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                {fmtViews(idea.outcome.total_views)} toplam izlenme
              </span>
            )}
            {idea.outcome.score != null && (
              <span className="text-[11px] text-[var(--color-text-secondary)]">
                YouTube&apos;da tür ortalamasının {idea.outcome.score.toFixed(2)}x&apos;i
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {idea.outcome.platforms.map((pl) => {
              const key = pl.platform as ContentPlatform;
              const c = PLATFORM_COLORS[key];
              const bits = [
                pl.views != null ? `${fmtViews(pl.views)} izlenme` : null,
                pl.likes != null ? `${fmtViews(pl.likes)} beğeni` : null,
                pl.comments != null ? `${fmtViews(pl.comments)} yorum` : null,
              ].filter(Boolean).join(' · ');
              const body = (
                <>
                  <span className="rounded-[var(--radius-sm)] px-1.5 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: c.bg, color: c.color }}>
                    {PLATFORM_LABELS[key]}
                  </span>
                  <span className="text-[11px] text-[var(--color-text-secondary)]">{bits || 'veri yok'}</span>
                </>
              );
              return pl.url ? (
                <a key={pl.platform} href={pl.url} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 transition-opacity hover:opacity-80 bg-[image:var(--surface-card)] border border-[var(--color-border)]"
                  >
                  {body}
                </a>
              ) : (
                <span key={pl.platform} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 bg-[image:var(--surface-card)] border border-[var(--color-border)]"
                >
                  {body}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {(idea.suggested_platforms.length > 0 || idea.suggested_format) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-[var(--color-text-muted)]">Öneri</span>
          {idea.suggested_platforms.map((p) => (
            <span key={p} className="rounded-full px-2 py-0.5 text-[11px] font-medium bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]">{SUGGEST_PLATFORM_LABELS[p]}</span>
          ))}
          {idea.suggested_format && (
            <span className="rounded-full px-2 py-0.5 text-[11px] font-medium bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]">{idea.suggested_format}</span>
          )}
        </div>
      )}

      {/* voting */}
      <div className="mt-5 border-t pt-4 border-[var(--color-border)]">
        <VoteSelector idea={idea} disabled={isPending} onVote={(v) => run(() => voteIdea(idea.id, v))} />
      </div>

      {isAdmin && idea.voters && (
        <div className="mt-3">
          <Button onClick={() => setShowVoters((v) => !v)} variant="ghost" size="xs" type="button">
            <Users className="h-3 w-3" /> {showVoters ? 'gizle' : 'kim ne verdi'}
          </Button>
          {showVoters && (
            <div className="mt-2 flex flex-wrap gap-1.5 rounded-[var(--radius-sm)] p-2 bg-[var(--color-bg-tertiary)]">
              {idea.voters.length === 0
                ? <span className="text-[11px] text-[var(--color-text-muted)]">Henüz oy yok</span>
                : idea.voters.map((v, i) => (
                    <span key={i} className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: VOTE_META[v.vote].bg, color: VOTE_META[v.vote].color }}>{v.name}: {VOTE_META[v.vote].label}</span>
                  ))}
            </div>
          )}
        </div>
      )}

      {/* AI */}
      <div className="mt-4">
        {comment ? (
          <div className="rounded-[var(--radius-sm)] p-3 bg-[var(--color-bg-tertiary)]">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1 text-xs font-medium text-[var(--color-accent)]"><Sparkles className="h-3 w-3" /> AI değerlendirme</span>
              {score != null && <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold bg-[var(--color-accent-muted)] text-[var(--color-accent)]">Tahmini tutma %{score}</span>}
            </div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--color-text-secondary)]">{comment}</p>
          </div>
        ) : isAdmin ? (
          <Button onClick={handleEvaluate} disabled={!commentsEnabled || isPending}
            title={commentsEnabled ? 'Claude ile değerlendir' : 'ANTHROPIC_API_KEY gerekli'}
            variant="secondary" size="md" className="w-full" type="button"
          >
            <Sparkles className="h-3.5 w-3.5" /> {isPending ? 'Değerlendiriliyor…' : 'Değerlendir'}
          </Button>
        ) : null}
      </div>

      {error && <p className="mt-2 text-[11px] text-[var(--color-error)]">{error}</p>}

      {/* admin decision */}
      {isAdmin && idea.status === 'OPEN' && (
        <div className="mt-4 flex flex-wrap gap-2 border-t pt-4 border-[var(--color-border)]">
          <Button onClick={() => run(() => approveIdea(idea.id))} disabled={isPending} className="flex-1">
            <ArrowRight className="h-4 w-4" /> Onayla ve panoya aktar
          </Button>
          <Button variant="secondary" onClick={() => run(() => rejectIdea(idea.id))} disabled={isPending}>
            <X className="h-4 w-4" /> Reddet
          </Button>
        </div>
      )}
      {idea.status === 'APPROVED' && (
        <p className="mt-3 text-[11px] text-[var(--color-success)]">İçerik panosuna aktarıldı, &quot;Fikirler&quot; sütununda.</p>
      )}

      {/* Fikirden metne: motor, başlığı ve konusu dolu yeni metinle açılır. */}
      {isAdmin && idea.status !== 'ARCHIVED' && (
        <Link href={`/motor?fikir=${idea.id}`} className={cn(buttonClass({ variant: 'secondary' }), 'mt-3 w-full')}>
          <Sparkles className="h-4 w-4" /> Metin yaz
        </Link>
      )}

      {/* Admins act on anything; authors on their own idea. */}
      {(isAdmin || idea.is_mine) && (
        <div className="mt-4 flex flex-wrap justify-end gap-2 border-t pt-3 border-[var(--color-border)]">
          {idea.status !== 'APPROVED' && (
            <Button onClick={() => { run(() => archiveIdea(idea.id, idea.status !== 'ARCHIVED')); onClose(); }} disabled={isPending}
              variant="secondary" size="sm" type="button"
            >
              {idea.status === 'ARCHIVED'
                ? <><ArchiveRestore className="h-3.5 w-3.5" /> Arşivden çıkar</>
                : <><Archive className="h-3.5 w-3.5" /> Arşivle</>}
            </Button>
          )}
          <ConfirmDialog
            title="Fikri sil"
            description={`"${idea.title}" silinecek. Bu işlem geri alınamaz.`}
            onConfirm={async () => { run(() => deleteIdea(idea.id)); return { success: true }; }}
            onSuccess={onClose}
            trigger={(
              <Button disabled={isPending} variant="danger" size="sm" type="button">
                <Trash2 className="h-3.5 w-3.5" /> {isAdmin ? 'Fikri sil' : 'Fikrimi sil'}
              </Button>
            )}
          />
        </div>
      )}
    </Dialog>
  );
}

// ── Board ────────────────────────────────────────────────────────────────────

export function IdeaBoard({ ideas, isAdmin, commentsEnabled }: { ideas: IdeaDTO[]; isAdmin: boolean; commentsEnabled: boolean }) {
  // Default to the live pool — decided and archived ideas stay out of the way.
  const [status, setStatus] = useState<'ALL' | IdeaStatus>('OPEN');
  const [filter, setFilter] = useState<'ALL' | IdeaCategory>('ALL');
  const [hookFilter, setHookFilter] = useState<HookFilter>('ALL');
  const [adding, setAdding] = useState(false);
  const [editIdea, setEditIdea] = useState<IdeaDTO | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const visible = ideas.filter(
    (i) =>
      (status === 'ALL' || i.status === status) &&
      (filter === 'ALL' || i.category === filter) &&
      matchesHookFilter(i.hook_type, hookFilter)
  );
  const statusCounts: Record<string, number> = { ALL: ideas.length };
  for (const i of ideas) statusCounts[i.status] = (statusCounts[i.status] ?? 0) + 1;

  // Re-derive from props so the sheet reflects fresh data after a vote.
  const detail = detailId ? ideas.find((i) => i.id === detailId) ?? null : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {STATUS_FILTERS.map((f) => (
          <FilterChip key={f.id} active={status === f.id} count={statusCounts[f.id] ?? 0} onClick={() => setStatus(f.id)}>
            {f.label}
          </FilterChip>
        ))}
        <Select
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'ALL' | IdeaCategory)}
          className="w-auto"
        >
          <option value="ALL">Tüm kategoriler</option>
          {CATEGORY_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
        <Select
          value={hookFilter}
          onChange={(e) => setHookFilter(e.target.value as HookFilter)}
          aria-label="Kanca tipine göre filtrele"
          className="w-auto"
        >
          <option value="ALL">Tüm kanca tipleri</option>
          {HOOK_TYPES.map((h) => <option key={h} value={h}>{HOOK_TYPE_LABELS[h]}</option>)}
          <option value={HOOK_FILTER_NONE}>Kanca tipi belirtilmemiş</option>
        </Select>
        <PageAction>
          <Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Fikir Ekle</Button>
        </PageAction>
      </div>

      {visible.length === 0 ? (
        <div className="surface-card">
          {ideas.length === 0
            ? <EmptyState icon={Lightbulb} title="Havuz boş" text="İlk fikri sen ekle." />
            : status === 'OPEN'
              ? <EmptyState icon={Lightbulb} title="Bekleyen fikir yok" text="Hepsi karara bağlanmış ya da arşivde." />
              : <EmptyState icon={Lightbulb} title="Eşleşen fikir yok" text="Filtreyi değiştirip yeniden bak." />}
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((idea) => (
            <IdeaCard key={idea.id} idea={idea} onOpen={() => setDetailId(idea.id)} />
          ))}
        </div>
      )}

      {adding && <IdeaFormModal onClose={() => setAdding(false)} />}
      {editIdea && <IdeaFormModal idea={editIdea} onClose={() => setEditIdea(null)} />}
      {detail && (
        <IdeaDetail
          idea={detail}
          isAdmin={isAdmin}
          commentsEnabled={commentsEnabled}
          onClose={() => setDetailId(null)}
          onEdit={setEditIdea}
        />
      )}
    </div>
  );
}
