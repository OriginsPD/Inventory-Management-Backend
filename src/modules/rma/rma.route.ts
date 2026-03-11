import { Elysia, t } from 'elysia';
import { RmaService } from './rma.service';
import { createRmaSchema } from './rma.validator';

export const createRmaRoutes = (rmaService: RmaService) => {
  return new Elysia({ prefix: '/rma' })
    .get('/', async () => rmaService.findAll(), {
      role: ['ADMIN', 'INVENTORY_OFFICER'],
      detail: { summary: 'List all RMA records', tags: ['RMA'] },
    })
    .get('/:id', async ({ params, set }) => {
      const rma = await rmaService.findById(params.id);
      if (!rma) { set.status = 404; return { message: 'RMA record not found' }; }
      return rma;
    }, {
      params: t.Object({ id: t.String() }),
      role: ['ADMIN', 'INVENTORY_OFFICER'],
      detail: { summary: 'Get RMA record by ID', tags: ['RMA'] },
    })
    .post('/', async ({ body, set, user }) => {
      const newRma = await rmaService.create(body, (user as any)?.name || (user as any)?.email || 'System');
      set.status = 201;
      return newRma;
    }, {
      body: createRmaSchema,
      role: ['ADMIN', 'INVENTORY_OFFICER'],
      detail: { summary: 'Create RMA record', tags: ['RMA'] },
    });
};
