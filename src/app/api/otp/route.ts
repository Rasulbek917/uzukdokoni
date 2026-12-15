import { z } from 'zod';
import { phoneSchema } from '@/lib/order';
import { body, route } from '@/server/http';
import { sendOtp } from '@/server/otp';

export const POST = route(
  async (request) => {
    const { phone } = await body(request, z.object({ phone: phoneSchema }));
    return { ok: true, ...(await sendOtp(phone)) };
  },
  { limit: ['otp-ip', 15, 3600] },
);
