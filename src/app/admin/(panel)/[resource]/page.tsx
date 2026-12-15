import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ResourceManager } from '@/components/admin/resource-manager';
import { isResource, resourceOf } from '@/lib/admin-resources';
import { pick } from '@/lib/locale';
import { listResource, staffPage } from '@/server/admin';

type Props = { params: Promise<{ resource: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { resource } = await params;
  return isResource(resource) ? { title: resourceOf(resource).title } : {};
}

export default async function ResourcePage({ params }: Props) {
  await staffPage('ADMIN');
  const { resource } = await params;
  if (!isResource(resource)) notFound();
  const items = await listResource(resource);
  const categories = resource === 'categories' ? items.filter((c) => !c.parentId).map((c) => ({ value: c.id, label: pick(c.name, 'uz') })) : [];
  return <ResourceManager resource={resource} items={items} options={{ categories }} />;
}
