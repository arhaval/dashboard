import { redirect } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { userService } from '@/services';
import { aiEngineService } from '@/services/ai-engine.service';
import { ideaService } from '@/services/idea.service';
import { platformForIdeaFormat, type ScriptPrefill } from './engine.constants';
import { MotorTabs } from './motor-tabs';
import { ScriptList } from './script-list';

export const dynamic = 'force-dynamic';

export default async function MotorPage({
  searchParams,
}: {
  searchParams: Promise<{ fikir?: string }>;
}) {
  const user = await userService.getCurrentUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN') redirect('/');

  const [scripts, formats] = await Promise.all([
    aiEngineService.listScripts(),
    aiEngineService.getFormats(),
  ]);
  const keyReady = Boolean(process.env.OPENAI_API_KEY);

  // Fikir Havuzu'ndaki "Metin yaz": yeni metin formu fikrin başlığıyla açılır.
  const { fikir } = await searchParams;
  const idea = fikir ? await ideaService.getRaw(fikir) : null;
  // Dış akıştan (Grok) gelen haberde asıl malzeme draft_text'tedir: olgular,
  // sayılar, kim ne demiş. Ekip fikirlerinde o alan boş, özet kullanılır.
  // Taslak taşınmadığında Motor haberi boş bir başlıkla açıyordu ve
  // "taslaktaki bilgiler korunur" kuralının korunacak bilgisi olmuyordu.
  const prefill: ScriptPrefill | undefined = idea
    ? {
        title: idea.title,
        topic: idea.summary ?? '',
        draftText: idea.draft_text ?? undefined,
        platform: platformForIdeaFormat(idea.suggested_format),
      }
    : undefined;

  return (
    <PageShell
      title="İçerik Motoru"
      description="Taslak yaz → Arhavalize et → düzenle → final onayla. Onaylı metinler gold standard olarak hafızaya kaydolur."
    >
      <MotorTabs />
      {!keyReady && (
        <div className="mb-4 rounded-[var(--radius-md)] border border-transparent bg-[var(--color-warning-muted)] px-4 py-2.5 text-sm text-[var(--color-warning)]">
          OPENAI_API_KEY tanımlı değil — metin yazıp saklayabilirsin, ama “Arhavalize Et” anahtar eklenene kadar çalışmaz.
        </div>
      )}
      <ScriptList key={idea?.id ?? 'yeni'} scripts={scripts} formats={formats} prefill={prefill} />
    </PageShell>
  );
}
