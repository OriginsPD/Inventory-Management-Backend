import { db } from '../../db';
import { auditLogs } from '../../db/schema';
import { desc, and, gte, lte, eq, like, sql } from 'drizzle-orm';

export type CreateAuditLogDto = {
  entityName: string;
  entityId: string;
  action: string;
  performedBy: string;
};

export type AuditQueryParams = {
  entity?: string;
  action?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
};

export class AuditRepository {
  async create(data: CreateAuditLogDto, tx: any = db) {
    const [newLog] = await tx.insert(auditLogs).values(data).returning();
    return newLog;
  }

  async findAll(params: AuditQueryParams = {}, tx: any = db) {
    const { entity, action, from, to, page = 1, limit = 50 } = params;

    const conditions: any[] = [];
    if (entity) conditions.push(like(auditLogs.entityName, `%${entity}%`));
    if (action) conditions.push(like(auditLogs.action, `%${action}%`));
    if (from) conditions.push(gte(auditLogs.performedAt, new Date(from)));
    if (to) conditions.push(lte(auditLogs.performedAt, new Date(to)));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const offset = (page - 1) * limit;

    const dataQuery = tx
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.performedAt))
      .limit(limit)
      .offset(offset);

    const countQuery = tx
      .select({ count: sql<number>`count(*)` })
      .from(auditLogs);

    let data_: any[];
    let totalCount: number;

    if (whereClause) {
      data_ = await dataQuery.where(whereClause);
      const countResult = await countQuery.where(whereClause);
      totalCount = Number(countResult[0]?.count ?? 0);
    } else {
      data_ = await dataQuery;
      const countResult = await countQuery;
      totalCount = Number(countResult[0]?.count ?? 0);
    }

    const pages = Math.ceil(totalCount / limit);

    return {
      data: data_,
      total: totalCount,
      page,
      pages,
    };
  }
}
