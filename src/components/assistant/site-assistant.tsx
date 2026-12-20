'use client';
import { useMutation } from '@tanstack/react-query';
import { Camera, PencilRuler, SendHorizontal, Sparkles, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Fragment, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useToastError } from '@/hooks/use-shop';
import { Link, usePathname } from '@/i18n/routing';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { encodeConfig, type RingConfig } from '@/lib/ring-config';
import type { RingLook } from '@/lib/ring-look';

const RingPreview = lazy(() => import('./ring-preview'));
const TryOn = lazy(() => import('../try-on/try-on'));

interface Design {
  title: string;
  note: string;
  config: RingConfig;
  look: RingLook;
  price: number | null;
}
interface Message {
  role: 'user' | 'assistant';
  content: string;
  designs?: Design[];
}

const STORE = 'royal-assistant';
const MAX = 1500;

/** Javobdagi «/custom-ring» kabi yo'llarni sayt havolasiga aylantiradi. */
function linked(text: string, onNavigate: () => void): ReactNode[] {
  return text.split(/(\/[a-z][\w-]*(?:\/[\w-]+)*(?:\?[\w=&-]+)?)/g).map((part, index) =>
    index % 2 ? (
      <Link key={index} href={part} onClick={onNavigate} className="font-semibold text-gold-dark underline underline-offset-2">{part}</Link>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

/** Saytning yon burchagidagi sun'iy intellekt yordamchisi. */
export function SiteAssistant() {
  const t = useTranslations('assistant');
  const locale = useLocale() as Locale;
  const toastError = useToastError();
  const [open, setOpen] = useState(false);
  // Suhbat sahifalar orasida saqlanadi (faqat shu brauzer oynasida). Oyna yopiq holda
  // render bo'ladi, shuning uchun server va brauzer HTML'i farq qilmaydi.
  const [messages, setMessages] = useState<Message[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) ?? '[]') as unknown;
      return Array.isArray(saved) ? (saved as Message[]) : [];
    } catch {
      return [];
    }
  });
  const [text, setText] = useState('');
  const [tryOn, setTryOn] = useState<RingLook | null>(null);
  // Konstruktorda pastda narx paneli bor: tugma uni to'smasligi uchun yuqoriroq turadi
  const raised = usePathname().startsWith('/custom-ring');
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-30)));
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  const ask = useMutation({
    mutationFn: (history: Message[]) =>
      api<{ reply: string; designs: Design[] }>('/api/assistant', {
        method: 'POST',
        json: { locale, messages: history.map(({ role, content }) => ({ role, content: content.slice(0, MAX) })) },
      }),
    onSuccess: (answer) => setMessages((current) => [...current, { role: 'assistant', content: answer.reply, designs: answer.designs }]),
    onError: (error) => {
      toastError(error);
      setMessages((current) => current.slice(0, -1));
    },
  });

  const send = (content: string) => {
    const value = content.trim();
    if (!value || ask.isPending) return;
    const history = [...messages, { role: 'user' as const, content: value }];
    setMessages(history);
    setText('');
    ask.mutate(history);
  };
  const close = () => setOpen(false);
  const suggestions = [t('ideaRing'), t('ideaDelivery'), t('ideaStores')];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? t('close') : t('open')}
        className={cn(
          'fixed right-4 z-40 grid h-14 w-14 place-items-center rounded-full bg-ink text-white shadow-[0_10px_30px_rgb(25_25_25/0.3)] transition-transform duration-300 ease-lux hover:scale-105 md:right-6',
          raised ? 'bottom-40 md:bottom-28' : 'bottom-20 md:bottom-6',
          open && 'max-md:hidden',
        )}
      >
        {open ? <X size={22} aria-hidden /> : <Sparkles size={22} aria-hidden className="text-gold" />}
      </button>

      {open && (
        <section
          role="dialog"
          aria-label={t('title')}
          className="fixed inset-0 z-50 flex flex-col bg-white md:inset-auto md:right-6 md:bottom-24 md:h-[min(680px,calc(100dvh-8rem))] md:w-[420px] md:border md:border-line md:shadow-[0_24px_60px_rgb(25_25_25/0.18)]"
        >
          <header className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-ink"><Sparkles size={17} aria-hidden className="text-gold" /></span>
            <span className="flex-1">
              <span className="block text-sm font-semibold">{t('title')}</span>
              <span className="block text-xs text-muted">{t('subtitle')}</span>
            </span>
            {messages.length > 0 && <button type="button" onClick={() => setMessages([])} className="min-h-10 px-2 text-xs text-muted hover:text-ink">{t('clear')}</button>}
            <button type="button" onClick={close} aria-label={t('close')} className="grid h-10 w-10 place-items-center text-muted hover:text-ink"><X size={20} aria-hidden /></button>
          </header>

          <div ref={list} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            <p className="max-w-[88%] bg-cream px-3.5 py-2.5 text-sm">{t('hello')}</p>
            {!messages.length && (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((idea) => <button key={idea} type="button" onClick={() => send(idea)} className="choice text-left text-xs">{idea}</button>)}
              </div>
            )}
            {messages.map((message, index) => (
              <div key={index} className={cn('flex flex-col', message.role === 'user' ? 'items-end' : 'items-start')}>
                <p className={cn('max-w-[88%] px-3.5 py-2.5 text-sm whitespace-pre-line', message.role === 'user' ? 'bg-ink text-white' : 'bg-cream')}>
                  {message.role === 'assistant' ? linked(message.content, close) : message.content}
                </p>
                {message.designs && message.designs.length > 0 && (
                  <div className="mt-2 grid w-full grid-cols-2 gap-2">
                    {message.designs.map((design, number) => (
                      <article key={number} className="flex flex-col border border-line">
                        <div className="relative aspect-square bg-[#f4f1ec]">
                          <Suspense fallback={null}><RingPreview look={design.look} /></Suspense>
                        </div>
                        <div className="flex flex-1 flex-col p-2.5">
                          <h3 className="text-[0.8125rem] font-semibold leading-snug">{design.title}</h3>
                          <p className="mt-1 line-clamp-3 text-[0.6875rem] text-muted">{design.note}</p>
                          {design.price !== null && <p className="mt-1.5 text-xs font-semibold tabular-nums">{formatPrice(design.price, locale)}</p>}
                          <div className="mt-auto grid gap-1.5 pt-2">
                            <Link href={{ pathname: '/custom-ring', query: { c: encodeConfig(design.config) } }} onClick={close} className="btn btn-solid btn-sm !min-h-9 !px-2 !text-[0.6875rem]">
                              <PencilRuler size={13} aria-hidden />{t('edit')}
                            </Link>
                            <button type="button" onClick={() => setTryOn(design.look)} className="btn btn-line btn-sm !min-h-9 !px-2 !text-[0.6875rem]">
                              <Camera size={13} aria-hidden />{t('tryOn')}
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {ask.isPending && (
              <p role="status" className="inline-flex items-center gap-1.5 bg-cream px-3.5 py-2.5 text-sm text-muted">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:120ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:240ms]" />
                <span className="sr-only">{t('thinking')}</span>
              </p>
            )}
          </div>

          <form
            className="flex items-end gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            onSubmit={(event) => {
              event.preventDefault();
              send(text);
            }}
          >
            <textarea
              ref={field}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  send(text);
                }
              }}
              rows={1}
              maxLength={MAX}
              aria-label={t('placeholder')}
              placeholder={t('placeholder')}
              className="field max-h-32 min-h-11 flex-1 resize-none py-2.5"
            />
            <button type="submit" disabled={!text.trim() || ask.isPending} aria-label={t('send')} className="grid h-11 w-11 shrink-0 place-items-center bg-ink text-white disabled:opacity-40">
              <SendHorizontal size={18} aria-hidden />
            </button>
          </form>
        </section>
      )}

      {tryOn && (
        <Suspense fallback={null}>
          <TryOn look={tryOn} onClose={() => setTryOn(null)} />
        </Suspense>
      )}
    </>
  );
}
