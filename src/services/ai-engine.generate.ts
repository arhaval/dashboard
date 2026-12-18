/**
 * İçerik Motoru'nun yazma adımı ("Arhavalize"): bir ai_scripts satırı için
 * bağlamı toplar, OpenAI'ye yazdırır, üretimi kaydeder.
 *
 * Motor sayfası da içerik panosundaki "Motor'la yaz" da bunu çağırır; yetki
 * denetimi ve sayfa yenileme çağıranındır.
 */

import { aiEngineService } from '@/services/ai-engine.service';
import { buildArhavalizePrompt } from '@/services/ai-engine.prompt';
import { OPENAI_CHAT_URL, OPENAI_MODEL } from '@/services/openai.constants';
import {
  CTA_TYPES,
  HOOK_FAMILIES,
  PAYOFF_TYPES,
  PLATFORM_LABELS,
  PROMPT_VERSION,
  coerceHookAlternatives,
  coerceTag,
  type EnginePlatform,
  type HookAlternative,
  type VarietyTags,
} from '@/app/(dashboard)/motor/engine.constants';

export interface GenerationResult {
  generationId?: string;
  output?: string;
  notes?: string[];
  tags?: VarietyTags;
  hookAlternatives?: HookAlternative[];
  error?: string;
}

export async function generateScript(scriptId: string, userId: string): Promise<GenerationResult> {
  const KEY = process.env.OPENAI_API_KEY;
  if (!KEY) return { error: 'OPENAI_API_KEY tanımlı değil' };

  const script = await aiEngineService.getScript(scriptId);
  if (!script) return { error: 'Metin bulunamadı' };
  if (!script.draft_text?.trim() && !script.source_facts?.trim()) {
    return { error: 'Önce bir taslak ya da bilgi girin — AI bilgi uyduramaz.' };
  }

  const ctx = await aiEngineService.buildContext(script.format_id);
  const { system, user: userMsg } = buildArhavalizePrompt({
    dnaSections: ctx.dna?.sections ?? null,
    formatLabel: ctx.format?.label ?? script.format_label ?? null,
    playbook: ctx.format?.playbook ?? null,
    golds: ctx.golds,
    references: ctx.references,
    recentTags: ctx.recentTags,
    hookEvidence: ctx.hookEvidence,
    scriptEvidence: ctx.scriptEvidence,
    input: {
      title: script.title,
      topic: script.topic,
      platform: script.platform
        ? PLATFORM_LABELS[script.platform as EnginePlatform] ?? script.platform
        : null,
      targetDuration: script.target_duration,
      draftText: script.draft_text,
      sourceFacts: script.source_facts,
    },
  });

  let output: string;
  let notes: string[] = [];
  let tags: VarietyTags = { hookFamily: null, payoffType: null, ctaType: null };
  let hookAlternatives: HookAlternative[] = [];
  try {
    const res = await fetch(OPENAI_CHAT_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        // temperature YOK: GPT-5 ailesi bu parametreyi reddediyor (400,
        // "Only the default (1) value is supported"). Çeşitlilik burada
        // sıcaklıkla değil, reasoning_effort ve prompt ile ayarlanır.
        // GPT-5.6 supports reasoning; medium balances quality vs. cost.
        reasoning_effort: 'medium',
        response_format: { type: 'json_object' },
        // No max token cap — length is driven by the target duration carried in
        // the prompt, not by inflating the output budget.
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userMsg },
        ],
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      // Name the model so we know which one failed — no silent fallback.
      return { error: `OpenAI hatası [${OPENAI_MODEL}] (${res.status}): ${body.slice(0, 200)}` };
    }
    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) return { error: `Boş yanıt geldi [${OPENAI_MODEL}]` };
    try {
      const parsed = JSON.parse(content);
      output = typeof parsed.script === 'string' ? parsed.script.trim() : '';
      notes = Array.isArray(parsed.notes) ? parsed.notes.map(String).filter(Boolean) : [];
      // Sözlük dışı bir etiket null olur; uydurma etiket çeşitlilik listesini
      // sessizce bozar, o yüzden kaydedilmez.
      tags = {
        hookFamily: coerceTag(HOOK_FAMILIES, parsed.hook_family),
        payoffType: coerceTag(PAYOFF_TYPES, parsed.payoff_type),
        ctaType: coerceTag(CTA_TYPES, parsed.cta_type),
      };
      hookAlternatives = coerceHookAlternatives(parsed.hook_alternatives);
    } catch {
      // Model ignored the JSON contract — fall back to raw text.
      output = String(content).trim();
    }
    if (!output) return { error: `Model boş metin döndürdü [${OPENAI_MODEL}]` };
  } catch (e) {
    return { error: `${e instanceof Error ? e.message : 'Ağ hatası'} [${OPENAI_MODEL}]` };
  }

  const saved = await aiEngineService.recordGeneration({
    scriptId,
    outputText: output,
    aiNotes: notes,
    dnaVersion: ctx.dna?.version ?? null,
    formatVersion: ctx.format?.version ?? null,
    promptVersion: PROMPT_VERSION,
    model: OPENAI_MODEL,
    referenceIds: ctx.references.map((r) => r.id),
    goldStandardScriptIds: ctx.golds.map((g) => g.id),
    tags,
    hookAlternatives,
    userId,
  });
  if (saved.error) return { error: saved.error };

  return { generationId: saved.id, output, notes, tags, hookAlternatives };
}
