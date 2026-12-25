'use client';

/**
 * Atılacak tweet: X'te görüneceği hâliyle, uzunluğu, kopyalama ve X'i metin
 * yazılı açma düğmesiyle. Paylaşmayı kişi X'te kendisi yapar.
 */

import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Button, buttonClass } from '@/components/ui/button';
import { TickMeter } from '@/components/ui/tick-meter';
import { TWEET_LIMIT, composeUrl, tweetLength, type Confidence } from '@/lib/news-wire';
import { XPost } from './x-post';

export function DraftTweet({ text, tone, onCompose }: {
  text: string;
  tone: Confidence['tone'];
  /** X'in gönderi penceresi açılırken. */
  onCompose?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const length = tweetLength(text);
  const over = length > TWEET_LIMIT;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Pano izni yoksa metin zaten ekranda ve seçilebilir.
    }
  }

  return (
    <XPost
      text={text}
      meta="taslak"
      size="lg"
      tone={tone === 'neutral' ? 'muted' : tone}
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={copy}>
            {copied ? <Check className="h-4 w-4 text-[var(--color-success)]" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
            {copied ? 'Kopyalandı' : 'Kopyala'}
          </Button>
          <a href={composeUrl(text)} target="_blank" rel="noopener noreferrer" onClick={onCompose} className={buttonClass({ size: 'sm', variant: 'secondary' })}>
            <ExternalLink className="h-4 w-4" aria-hidden /> X&apos;te yaz
          </a>
          <span className="ml-1 flex items-center gap-2 text-xs tabular-nums text-[var(--color-text-secondary)]">
            <TickMeter className="w-16" pct={(length / TWEET_LIMIT) * 100} tone={over ? 'warning' : 'muted'} label="Tweet uzunluğu" />
            {length}/{TWEET_LIMIT}
          </span>
        </div>
      }
    />
  );
}
