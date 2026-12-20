'use client';
import { useMutation } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useToastError } from '@/hooks/use-shop';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AI_PROMPT_MAX } from '@/lib/ring-ai';
import type { RingConfig } from '@/lib/ring-config';

interface Props {
  onDesign: (config: RingConfig) => void;
  autoFocus?: boolean;
  className?: string;
}

/** Mijoz uzukni so'z bilan tasvirlaydi, sun'iy intellekt sozlamani to'ldiradi. */
export function AiPanel({ onDesign, autoFocus = false, className }: Props) {
  const t = useTranslations('custom');
  const locale = useLocale();
  const toastError = useToastError();
  const [prompt, setPrompt] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const design = useMutation({
    mutationFn: () => api<{ config: RingConfig; note: string }>('/api/designs/ai', { method: 'POST', json: { prompt, locale } }),
    onSuccess: (result) => {
      onDesign(result.config);
      setNote(result.note);
    },
    onError: toastError,
  });
  const ready = prompt.trim().length >= 3 && !design.isPending;
  return (
    <section aria-labelledby="ai-title" className={cn('border border-gold/40 bg-cream/60 p-4 md:p-5', className)}>
      <h2 id="ai-title" className="flex items-center gap-2 text-base font-semibold"><Sparkles size={18} aria-hidden className="text-gold-dark" />{t('aiTitle')}</h2>
      <p className="mt-1.5 text-sm text-muted">{t('aiLead')}</p>
      <form
        className="mt-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) design.mutate();
        }}
      >
        <textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && ready) design.mutate();
          }}
          maxLength={AI_PROMPT_MAX}
          rows={3}
          autoFocus={autoFocus}
          aria-label={t('aiTitle')}
          placeholder={t('aiPlaceholder')}
          className="field min-h-24 w-full resize-y bg-white"
        />
        <button type="submit" disabled={!ready} aria-busy={design.isPending} className="btn btn-solid mt-3 w-full">
          {design.isPending ? t('aiBusy') : t('aiButton')}
        </button>
      </form>
      {note && !design.isPending && <p role="status" className="mt-3 text-sm">{note}</p>}
    </section>
  );
}
