import { db } from '../../db';
import { auditLogs } from '../../db/schema';
import { desc } from 'drizzle-orm';

export type CreateAuditLogDto = {
  entityName: string;
  entityId: string;
  action: string;
  performedBy: string;
};

export class AuditRepository {
  async create(data: CreateAuditLogDto, tx: any = db) {
    const [newLog] = await tx.insert(auditLogs).values(data).returning();
    return newLog;
  }

  async findAll(tx: any = db) {
    return await tx.select().from(auditLogs).orderBy(desc(auditLogs.performedAt));
  }
}
