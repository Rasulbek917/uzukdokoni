import type { Metadata } from 'next';
import { Head, Pager, Table } from '@/components/admin/bits';
import { formatDate } from '@/lib/locale';
import { staffPage } from '@/server/admin';
import { db } from '@/server/db';

export const metadata: Metadata = { title: 'Amallar tarixi' };
const SIZE = 50;
const ACTION: Record<string, string> = { create: 'Yaratdi', update: 'O‘zgartirdi', delete: 'O‘chirdi', reorder: 'Tartibladi', status: 'Holatni o‘zgartirdi', note: 'Izoh yozdi', cashPaid: 'Naqd to‘lovni belgiladi', refunded: 'Qaytarilgan deb belgiladi', production: 'Bosqichni o‘zgartirdi', export: 'Excel yukladi', upload: 'Fayl yukladi', stock: 'Qoldiqni o‘zgartirdi', approved: 'Tasdiqladi', rejected: 'Rad etdi', identityView: 'Pasportni ochdi' };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await staffPage('SUPER_ADMIN');
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [logs, total] = await Promise.all([db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, skip: (page - 1) * SIZE, take: SIZE, include: { user: { select: { name: true, email: true } } } }), db.auditLog.count()]);
  return (
    <>
      <Head title="Amallar tarixi" lead="Xodimlar panelda bajargan o‘zgarishlar." />
      <Table head={['Sana', 'Xodim', 'Amal', 'Bo‘lim', 'Tafsilot']} empty={!logs.length && 'Hali amal yo‘q'}>
        {logs.map((l) => <tr key={l.id}><td className="whitespace-nowrap">{formatDate(l.createdAt, 'uz', true)}</td><td>{l.user?.name ?? l.user?.email ?? 'Tizim'}</td><td>{ACTION[l.action] ?? l.action}</td><td>{l.entity}</td><td>{l.data !== null && <details><summary className="link-line inline-block text-xs text-muted">Ko‘rish</summary><pre className="mt-2 max-w-md overflow-x-auto text-xs whitespace-pre-wrap">{JSON.stringify(l.data, null, 1).slice(0, 1500)}</pre></details>}</td></tr>)}
      </Table>
      <Pager page={page} pages={Math.ceil(total / SIZE)} params={{}} />
    </>
  );
}
