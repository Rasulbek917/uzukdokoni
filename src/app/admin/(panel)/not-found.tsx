import Link from 'next/link';

/** Boshqaruv panelidagi mavjud bo'lmagan sahifa: panel ichida, o'zbekcha. */
export default function AdminNotFound() {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="font-serif text-6xl text-coal">404</p>
      <h1 className="mt-4 font-serif text-2xl text-umber">Sahifa topilmadi</h1>
      <p className="mt-3 text-sm text-sand">Bu bo‘lim o‘chirilgan yoki manzil noto‘g‘ri yozilgan.</p>
      <Link href="/admin" className="btn btn-solid mt-8 inline-flex">Umumiy ko‘rinishga qaytish</Link>
    </div>
  );
}
