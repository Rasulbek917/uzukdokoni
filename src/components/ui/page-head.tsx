import { Breadcrumbs } from './bits';

/** Oddiy sahifa boshi: yo'l, sarlavha va bitta tushuntirish gapi. */
export function PageHead({ title, lead, parents = [] }: { title: string; lead?: string; parents?: { label: string; href?: string }[] }) {
  return (
    <header className="shell pt-5 pb-8 md:pt-8 md:pb-12">
      <Breadcrumbs items={[...parents, { label: title }]} />
      <h1 className="mt-6 max-w-[20ch] text-[2.5rem] md:mt-10 md:text-[4rem]">{title}</h1>
      {lead && <p className="mt-4 max-w-[60ch] text-muted md:text-base">{lead}</p>}
    </header>
  );
}
