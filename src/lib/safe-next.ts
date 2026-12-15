/** Kirishdan keyingi manzil: faqat shu saytdagi yo'l, boshqa saytga yo'naltirib bo'lmaydi. */
export const safeNext = (next: string | undefined, fallback: string) => (next && /^\/(?![/\\])[\w\-/?=&]*$/.test(next) ? next : fallback);
