import { z } from 'zod';

/** Xodim paroli mijoznikidan uzunroq bo'lishi shart. */
export const minPassword = (staff: boolean) => (staff ? 10 : 8);

export const credentialsSchema = z.object({
  /** Kirish logini. Bo'sh — email yo'q (telefon bilan kiriladi). */
  email: z.union([z.literal(''), z.email('email').max(120)]).transform((value) => value.toLowerCase()),
  currentPassword: z.string().max(200).default(''),
  /** Bo'sh — parol o'zgarmaydi. */
  newPassword: z.string().max(200).default(''),
});
export type CredentialsInput = z.output<typeof credentialsSchema>;
