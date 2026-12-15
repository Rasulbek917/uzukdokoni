'use client';
import { useMutation } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Field } from '@/components/ui/form';
import { useMe, useToastError } from '@/hooks/use-shop';
import { Link } from '@/i18n/routing';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDate, type Locale } from '@/lib/locale';
import type { ProductReview } from '@/lib/types';
import { useUi } from '@/store/shop';

export function Stars({ value }: { value: number }) {
  const t = useTranslations('product');
  return (
    <span role="img" aria-label={t('rating', { value: Math.round(value * 10) / 10 })} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={15} strokeWidth={1.3} className={n <= Math.round(value) ? 'fill-gold text-gold' : 'text-line-strong'} />)}
    </span>
  );
}

export function Reviews({ productId, reviews }: { productId: string; reviews: ProductReview[] }) {
  const t = useTranslations('product');
  const locale = useLocale() as Locale;
  const { data } = useMe();
  const [writing, setWriting] = useState(false);
  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 className="text-[2rem] md:text-[2.5rem]">{t('reviews')}</h2>
        {data && (data.user ? <button type="button" onClick={() => setWriting(!writing)} aria-expanded={writing} className="link-line text-sm font-semibold">{t('writeReview')}</button> : <Link href="/login" className="link-line text-sm font-semibold">{t('writeReview')}</Link>)}
      </div>
      {writing && <ReviewForm productId={productId} onDone={() => setWriting(false)} />}
      {reviews.length === 0 ? (
        <p className="mt-4 max-w-[60ch] text-muted">{t('noReviews')}</p>
      ) : (
        <ul className="mt-6 grid gap-x-12 md:grid-cols-2">
          {reviews.map((review) => (
            <li key={review.id} className="border-t border-line py-6">
              <div className="flex items-center justify-between gap-4"><p className="font-medium">{review.author}</p><Stars value={review.rating} /></div>
              <p className="mt-2 text-[#3c3a37]">{review.text}</p>
              <time dateTime={review.date} className="mt-2 block text-xs text-muted">{formatDate(review.date, locale)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReviewForm({ productId, onDone }: { productId: string; onDone: () => void }) {
  const t = useTranslations('product');
  const toast = useUi((s) => s.toast);
  const toastError = useToastError();
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const send = useMutation({
    mutationFn: () => api('/api/reviews', { json: { productId, rating, text } }),
    onSuccess: () => {
      toast(t('reviewSent'));
      onDone();
    },
    onError: toastError,
  });
  return (
    <form
      noValidate className="mt-6 max-w-xl space-y-4 border-t border-line pt-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim().length < 10) return setError('reviewShort');
        send.mutate();
      }}
    >
      <div role="radiogroup" aria-label={t('reviews')} className="-ml-2 flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={n === rating} aria-label={t('rating', { value: n })} onClick={() => setRating(n)} className="icon-btn"><Star size={24} strokeWidth={1.3} className={cn('transition-colors', n <= rating ? 'fill-gold text-gold' : 'text-line-strong')} /></button>
        ))}
      </div>
      <Field label={t('reviewText')} error={error}>
        {(props) => <textarea {...props} rows={4} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} className="field" />}
      </Field>
      <button className="btn btn-solid" disabled={send.isPending}>{t('reviewSend')}</button>
    </form>
  );
}
