import { z } from 'zod';

const date = (code: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, code).refine((value) => !Number.isNaN(Date.parse(value)) && value >= '1910-01-01' && value <= new Date().toISOString().slice(0, 10), code);

/** JSHSHIR: 1-raqam jins va asr, keyingi 6 tasi tug'ilgan sana (KKOOYY). */
export const pinflMatches = (pinfl: string, birthDate: string) => {
  const [year, month, day] = birthDate.split('-') as [string, string, string];
  return pinfl.slice(1, 7) === `${day}${month}${year.slice(2)}`;
};

export const identitySchema = z
  .object({
    fullName: z.string().trim().min(5, 'fullName').max(120, 'tooLong'),
    birthDate: date('birthDate'),
    document: z.string().transform((value) => value.toUpperCase().replace(/[\s-]/g, '')).pipe(z.string().regex(/^[A-Z]{2}\d{7}$/, 'document')),
    pinfl: z.string().transform((value) => value.replace(/\s/g, '')).pipe(z.union([z.literal(''), z.string().regex(/^\d{14}$/, 'pinfl')], 'pinfl')),
    issuedAt: z.union([z.literal(''), date('issuedAt')], 'issuedAt'),
    consent: z.literal(true, 'consent'),
  })
  .superRefine((value, context) => {
    if (value.pinfl && !pinflMatches(value.pinfl, value.birthDate)) context.addIssue({ code: 'custom', path: ['pinfl'], message: 'pinflDate' });
    if (value.issuedAt && value.issuedAt <= value.birthDate) context.addIssue({ code: 'custom', path: ['issuedAt'], message: 'issuedAt' });
  });
export type IdentityInput = z.input<typeof identitySchema>;
export type IdentityData = Omit<z.output<typeof identitySchema>, 'consent'>;

/** AB1234567 → AB •••• 567; JSHSHIR → oxirgi 4 raqam */
export const maskIdentity = ({ fullName, birthDate, document, pinfl, issuedAt }: IdentityData): IdentityData => ({
  fullName, birthDate, issuedAt, document: `${document.slice(0, 2)} •••• ${document.slice(-3)}`, pinfl: pinfl && `•••• •••• •• ${pinfl.slice(-4)}`,
});
