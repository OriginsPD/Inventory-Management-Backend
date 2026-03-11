import { Elysia, t } from 'elysia';
import { AuditService } from './audit.service';

export const createAuditRoutes = (auditService: AuditService) => {
  return new Elysia({ prefix: '/audit' })
    .get(
      '/',
      async ({ query }) => {
        const page = query.page ? Number(query.page) : 1;
        const limit = query.limit ? Number(query.limit) : 50;
        return auditService.findAll({
          entity: query.entity || undefined,
          action: query.action || undefined,
          from: query.from || undefined,
          to: query.to || undefined,
          page,
          limit,
        });
      },
      {
        query: t.Object({
          entity: t.Optional(t.String()),
          action: t.Optional(t.String()),
          from: t.Optional(t.String()),
          to: t.Optional(t.String()),
          page: t.Optional(t.String()),
          limit: t.Optional(t.String()),
        }),
        detail: {
          summary: 'Get all audit logs with optional filtering and pagination',
          tags: ['Audit'],
        }
      }
    );
};
