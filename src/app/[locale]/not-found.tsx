import { useTranslations } from 'next-intl';
import { Empty } from '@/components/ui/bits';
import { Link } from '@/i18n/routing';

export default function NotFound() {
  const t = useTranslations('errors');
  const nav = useTranslations('nav');
  return (
    <div className="shell">
      <Empty title={t('notFoundTitle')} text={t('notFoundText')}>
        <Link href="/catalog" className="btn btn-solid">{nav('catalog')}</Link>
        <Link href="/" className="btn btn-line">{nav('home')}</Link>
      </Empty>
    </div>
  );
}
