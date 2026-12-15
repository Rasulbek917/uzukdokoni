import { MapPin } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { formatPhone } from '@/lib/phone';
import type { StoreInfo } from '@/server/content';
import { Empty } from './bits';
import { Reveal } from './reveal';

export async function StoreList({ stores }: { stores: StoreInfo[] }) {
  const t = await getTranslations('pages');
  if (!stores.length) return <Empty title={t('noStores')} />;
  return (
    <ul className="border-t border-line">
      {stores.map((store, index) => (
        <Reveal as="li" key={store.id} index={index} className="grid gap-x-10 gap-y-4 border-b border-line py-8 md:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_auto] md:items-start">
          <div>
            <h2 className="text-[1.75rem]">{store.name}</h2>
            <p className="mt-2 max-w-[44ch] text-muted">{store.address}</p>
          </div>
          <dl className="grid gap-3 text-sm">
            {store.landmark && <div><dt className="text-muted">{t('landmark')}</dt><dd>{store.landmark}</dd></div>}
            <div><dt className="text-muted">{t('hours')}</dt><dd>{store.hours}</dd></div>
            <div><dd><a href={`tel:${store.phone}`} className="link-line font-semibold tabular-nums">{formatPhone(store.phone)}</a></dd></div>
          </dl>
          {store.mapUrl && <a href={store.mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-line btn-sm w-fit"><MapPin size={16} strokeWidth={1.5} />{t('map')}</a>}
        </Reveal>
      ))}
    </ul>
  );
}
