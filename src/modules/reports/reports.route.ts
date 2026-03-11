import { Elysia, t } from 'elysia';
import { ReportsService } from './reports.service';

export const createReportsRoutes = (reportsService: ReportsService) => {
  return new Elysia({ prefix: '/reports' })
    .get(
      '/inventory-by-model',
      async () => {
        return reportsService.getInventoryByModel();
      },
      {
        detail: {
          summary: 'Get inventory counts grouped by device model',
          tags: ['Reports'],
        }
      }
    )
    .get(
      '/status-distribution',
      async () => {
        return reportsService.getStatusDistribution();
      },
      {
        detail: {
          summary: 'Get distribution of devices by their status',
          tags: ['Reports'],
        }
      }
    )
    .get(
      '/dispatches',
      async ({ query }) => {
        return reportsService.getDispatchSummary(query.startDate, query.endDate);
      },
      {
        query: t.Object({
          startDate: t.Optional(t.String()),
          endDate: t.Optional(t.String()),
        }),
        detail: {
          summary: 'Get summary of dispatches with optional date filtering',
          tags: ['Reports'],
        }
      }
    )
    .get(
      '/damage-summary',
      async () => {
        return reportsService.getDamagedSummary();
      },
      {
        detail: {
          summary: 'Get summary of all logged device damages',
          tags: ['Reports'],
        }
      }
    )
    .get(
      '/testing-summary',
      async () => {
        return reportsService.getTestingSummary();
      },
      {
        detail: {
          summary: 'Get QC testing pass/fail summary',
          tags: ['Reports'],
        }
      }
    )
    .get(
      '/replacements-summary',
      async () => {
        return reportsService.getReplacementsSummary();
      },
      {
        detail: {
          summary: 'Get device replacements summary',
          tags: ['Reports'],
        }
      }
    )
    .get(
      '/stock-trend',
      async () => {
        return reportsService.getStockTrend();
      },
      {
        detail: {
          summary: 'Get stock received trend over last 12 months',
          tags: ['Reports'],
        }
      }
    )
    .get(
      '/dispatch-trend',
      async () => {
        return reportsService.getDispatchTrend();
      },
      {
        detail: {
          summary: 'Get dispatch trend over last 12 months',
          tags: ['Reports'],
        }
      }
    );
};
