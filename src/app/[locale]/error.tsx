'use client';
import { useTranslations } from 'next-intl';
import { Empty } from '@/components/ui/bits';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('errors');
  return (
    <div className="shell">
      <Empty title={t('title')} text={t('server')}>
        <button type="button" onClick={reset} className="btn btn-solid">{t('retry')}</button>
      </Empty>
    </div>
  );
}
