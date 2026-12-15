import { getLocale, getTranslations } from 'next-intl/server';
import Image from 'next/image';
import { DeleteDesign } from '@/components/account/delete-design';
import { Empty } from '@/components/ui/bits';
import { Link } from '@/i18n/routing';
import { pick, type Locale } from '@/lib/locale';
import { formatPrice } from '@/lib/money';
import { ringConfigSchema } from '@/lib/ring-config';
import { describeRing } from '@/server/cart';
import { db } from '@/server/db';
import { getRingOptions } from '@/server/ring-options';
import { currentUser } from '@/server/session';

export default async function DesignsPage() {
  const [user, t, nav, locale] = await Promise.all([currentUser(), getTranslations('account'), getTranslations('nav'), getLocale() as Promise<Locale>]);
  if (!user) return null;
  const designs = await db.savedRingDesign.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 60, include: { configuration: { include: { ringModel: true } } } });
  if (!designs.length) return <Empty title={t('noDesigns')}><Link href="/custom-ring" className="btn btn-solid">{nav('custom')}</Link></Empty>;
  const options = await getRingOptions();
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
      {designs.map(({ id, shareCode, name, configuration }) => {
        const config = ringConfigSchema.safeParse(configuration.config);
        const image = configuration.previewUrl ?? configuration.ringModel.image;
        return (
          <li key={id}>
            <Link href={`/custom-ring?design=${shareCode}`} className="group block">
              <div className="relative aspect-square overflow-hidden bg-cream">{image && <Image src={image} alt="" fill unoptimized={Boolean(configuration.previewUrl)} sizes="(min-width: 1280px) 25vw, 50vw" className="object-cover transition-transform duration-700 ease-lux group-hover:scale-[1.05]" />}</div>
              <h2 className="mt-4 text-2xl">{name || pick(configuration.ringModel.name, locale)}</h2>
              <p className="mt-1 text-sm text-muted">{config.success && describeRing(options, config.data)[locale]}</p>
              <p className="mt-2 font-semibold tabular-nums">{formatPrice(Number(configuration.price), locale)}</p>
            </Link>
            <div className="mt-3 flex items-center gap-5 text-sm">
              <Link href={`/custom-ring?design=${shareCode}`} className="link-line font-semibold">{t('openDesign')}</Link>
              <DeleteDesign id={id} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
