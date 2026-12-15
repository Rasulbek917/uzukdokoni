import { z } from 'zod';
import { REGIONS } from './regions';

export const addressSchema = z.object({
  label: z.string().trim().max(40, 'tooLong').default(''),
  region: z.string().refine((value) => value in REGIONS, 'required'),
  district: z.string().trim().min(2, 'required').max(80, 'tooLong'),
  street: z.string().trim().min(4, 'required').max(160, 'tooLong'),
  landmark: z.string().trim().max(160, 'tooLong').default(''),
  isDefault: z.boolean().default(false),
});
