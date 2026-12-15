import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { db, type Tx } from './db';

export const audit = (
  userId: string | null,
  action: string,
  entity: string,
  entityId?: string | null,
  data?: unknown,
  client: Tx | typeof db = db,
) =>
  client.auditLog.create({
    data: {
      userId, action, entity, entityId: entityId ?? null,
      data: data === undefined ? undefined : (JSON.parse(JSON.stringify(data)) as Prisma.InputJsonValue),
    },
  });
