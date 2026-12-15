import { CardSkeleton } from '@/components/product/product-card';

export default function Loading() {
  return (
    <div className="shell pt-16 md:pt-24" aria-busy="true">
      <div className="skeleton h-12 w-64" />
      <div className="mt-16 grid grid-cols-2 gap-x-3 gap-y-9 md:gap-x-6 lg:ml-[300px] xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} />)}
      </div>
    </div>
  );
}
