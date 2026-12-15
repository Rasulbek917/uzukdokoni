/** Istalgan ko'rinishdagi raqamni +998XXXXXXXXX ga keltiradi; noto'g'ri bo'lsa null. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  const full = digits.length === 9 ? `998${digits}` : digits;
  return /^998\d{9}$/.test(full) ? `+${full}` : null;
}

/** +998901234567 → +998 90 123 45 67 */
export function formatPhone(phone: string): string {
  const match = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return match ? `+998 ${match.slice(1).join(' ')}` : phone;
}

/** Yozish paytidagi niqob: faqat 9 ta milliy raqam saqlanadi. */
export function maskPhone(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('998')) digits = digits.slice(3);
  digits = digits.slice(0, 9);
  const groups = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)].filter(Boolean);
  return `+998 ${groups.join(' ')}`;
}
