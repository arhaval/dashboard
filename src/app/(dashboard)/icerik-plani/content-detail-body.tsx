'use client';

/** Kart detayının içi: solda sekmeler (metin, fikir, notlar, medya, kurgu), sağda seçimli alanlar. */

import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { PanelTabs, TabPanel } from '@/components/ui/panel-tabs';
import { Select } from '@/components/ui/select';
import { editDue, moveTargets, needsKind, stageLabel, voiceDue, type ContentStage } from '@/lib/content-board';
import type { ContentFieldsInput } from '@/lib/validations/content';
import { AutoField } from './auto-field';
import { CardResults } from './card-results';
import { ContentFieldsForm } from './content-fields';
import { DeliveryBar } from './delivery-bar';
import { MediaPanel } from './media-panel';
import { PublicationList } from './publication-list';
import { ScriptEditor } from './script-editor';
import { updateContent, type ContentDetail } from './queue-actions';
import type { ContentQueueItem } from './content-queue.constants';
import type { ContentDetailProps } from './content-detail';

interface BodyProps extends ContentDetailProps {
  detail: ContentDetail;
  /** Karttaki alanları birleştirir (arada değişen başka alan ezilmez). */
  onCard: (patch: Partial<ContentQueueItem>) => void;
  onReload: () => void;
}

const TABS = [
  { key: 'metin', label: 'Metin' },
  { key: 'fikir', label: 'Fikir' },
  { key: 'notlar', label: 'Notlar ve kaynaklar' },
  { key: 'medya', label: 'Medya' },
  { key: 'kurgu', label: 'Kurgu notları' },
];

export function ContentDetailBody({ detail, people, userId, userRole, canEdit, onMove, onEditPublications, onCard, onReload }: BodyProps) {
  const { card, publications } = detail;
  const [tab, setTab] = useState(card.stage === 'FIKIR' ? 'fikir' : 'metin');
  const [error, setError] = useState<string | null>(null);
  const body = { ...card, has_body: Boolean(card.content_text?.trim()) };
  const published = card.stage === 'YAYINLANDI';
  const myVoice = voiceDue(body) && card.voiced_by === userId;
  const myEdit = editDue(body) && (card.edited_by === userId || (!card.edited_by && userRole === 'EDITOR'));

  async function save(patch: ContentFieldsInput): Promise<{ error?: string }> {
    const res = await updateContent(card.id, patch);
    if (res.error !== undefined) return { error: res.error };
    onCard(res.card);
    return {};
  }

  /** Seçimli alanlar: ekranda hemen değişir, sunucu reddederse geri döner. */
  async function change(patch: ContentFieldsInput) {
    const previous = Object.fromEntries(Object.keys(patch).map((k) => [k, card[k as keyof ContentQueueItem]]));
    onCard(patch);
    const res = await save(patch);
    setError(res.error ?? null);
    if (res.error) onCard(previous);
  }

  async function deliverEdit(video_url: string | null) {
    const saved = await save({ video_url });
    if (saved.error) return saved;
    if (await onMove(card, 'YAYINA_HAZIR')) onReload();
    return {};
  }

  const longField = (key: 'description' | 'notes' | 'edit_notes', label: string, placeholder: string) => (
    <TabPanel idPrefix="icerik" tabKey={{ description: 'fikir', notes: 'notlar', edit_notes: 'kurgu' }[key]} hidden={tab !== { description: 'fikir', notes: 'notlar', edit_notes: 'kurgu' }[key]}>
      <AutoField label={label} rows={12} value={card[key]} readOnly={!canEdit} placeholder={canEdit ? placeholder : 'Henüz yazılmadı'} save={(v) => save({ [key]: v.trim() ? v : null })} />
    </TabPanel>
  );

  return (
    <div className="space-y-4">
      {myVoice && <DeliveryBar kind="VOICE" currentUrl={card.voice_url} onDeliver={(voice_url) => save({ voice_url, voice_status: 'TAMAMLANDI' })} />}
      {myEdit && <DeliveryBar kind="EDIT" currentUrl={card.video_url} onDeliver={deliverEdit} />}

      <AutoField label="Başlık" value={card.title} readOnly={!canEdit} save={(title) => save({ title })} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <PanelTabs items={TABS} value={tab} onChange={setTab} idPrefix="icerik" label="Kart bölümleri" className="mb-4 overflow-y-hidden" />
          <TabPanel idPrefix="icerik" tabKey="metin" hidden={tab !== 'metin'}>
            <ScriptEditor detail={detail} people={people} readOnly={!canEdit} onReload={onReload} onSaved={(content_text) => onCard({ content_text })} />
          </TabPanel>
          {longField('description', 'Video fikri ve açıklaması', 'Bu video neyi anlatıyor, izleyen neden kalsın?')}
          {longField('notes', 'Notlar ve araştırma kaynakları', 'Kaynak bağlantıları, alıntılar, kontrol edilecek bilgiler')}
          <TabPanel idPrefix="icerik" tabKey="medya" hidden={tab !== 'medya'}><MediaPanel card={card} readOnly={!canEdit} save={save} /></TabPanel>
          {longField('edit_notes', 'Kurgu notları', 'Tempo, müzik, ekrana gelecek yazılar, örnek videolar')}
        </div>

        <aside className="space-y-4 lg:border-l lg:border-[var(--color-border)] lg:pl-6">
          {!published && canEdit && (
            <div>
              <Label htmlFor="asama-sec" className="mb-1.5 block text-xs">Aşama</Label>
              <Select id="asama-sec" value={card.stage} onChange={(e) => void onMove(card, e.target.value as ContentStage).then((ok) => { if (ok) onReload(); })}>
                <option value={card.stage}>{stageLabel(card.stage)}</option>
                {moveTargets(body).map((s) => <option key={s} value={s}>{stageLabel(s)}</option>)}
              </Select>
            </div>
          )}
          <CardResults results={detail.results} />
          {published && <PublicationList card={card} publications={publications} onEdit={canEdit ? () => onEditPublications(card, publications) : undefined} />}
          <ContentFieldsForm value={card} onChange={(patch) => void change(patch)} people={people} disabled={!canEdit} kindRequired={needsKind(card.stage)} />
          {error && <p role="alert" className="text-xs text-[var(--color-error)]">{error}</p>}
        </aside>
      </div>
    </div>
  );
}
