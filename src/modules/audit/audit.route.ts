import { Elysia, t } from 'elysia';
import { AuditService } from './audit.service';

export const createAuditRoutes = (auditService: AuditService) => {
  return new Elysia({ prefix: '/audit' })
    .get(
      '/',
      async () => {
        return auditService.findAll();
      },
      {
        detail: {
          summary: 'Get all audit logs',
          tags: ['Audit'],
        }
      }
    );
};
