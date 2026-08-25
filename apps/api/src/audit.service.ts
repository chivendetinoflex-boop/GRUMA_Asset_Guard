import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RequestUser } from './common/current-user.decorator';

@Injectable()
export class AuditService {
  async record(
    db: Prisma.TransactionClient,
    user: RequestUser,
    entry: { action: string; entity: string; entityId?: string | null; assetTag?: string | null; oldValue?: Prisma.InputJsonValue; newValue?: Prisma.InputJsonValue; ipAddress?: string | null },
  ) {
    await db.auditLog.create({
      data: {
        userId: user.id,
        userName: user.email,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        assetTag: entry.assetTag ?? null,
        oldValue: entry.oldValue,
        newValue: entry.newValue,
        ipAddress: entry.ipAddress ?? null,
      },
    });
  }
}
