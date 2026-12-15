import Image from 'next/image';
import Link from 'next/link';
import { formatPrice } from '@/lib/money';

export function TopList({ rows, linked }: { linked: boolean; rows: { name: string; image: string | null; quantity: number; total: number; productId: string | null }[] }) {
  if (!rows.length) return <p className="text-sm text-muted">Hali sotuv yo‘q. To‘langan yoki topshirilgan buyurtmalar shu yerda hisoblanadi.</p>;
  return (
    <ol>
      {rows.map((row) => (
        <li key={row.productId ?? row.name} className="flex items-center gap-3 border-b border-line py-2.5 text-sm first:pt-0 last:border-0 last:pb-0">
          <span className="relative h-11 w-11 shrink-0 overflow-hidden bg-cream">{row.image && <Image src={row.image} alt="" fill sizes="44px" className="object-cover" />}</span>
          <span className="min-w-0 flex-1"><span className="block truncate">{linked && row.productId ? <Link href={`/admin/products/${row.productId}`} className="link-line">{row.name}</Link> : row.name}</span><span className="text-xs text-muted tabular-nums">{row.quantity} ta sotilgan</span></span>
          <span className="text-right font-medium whitespace-nowrap tabular-nums">{formatPrice(row.total)}</span>
        </li>
      ))}
    </ol>
  );
}
