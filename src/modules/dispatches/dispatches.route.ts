import { Elysia, t } from 'elysia';
import { DispatchesService } from './dispatches.service';
import { createDispatchSchema, dispatchParamsSchema } from './dispatches.validator';

// For response schemas
import { devices, customers, dispatches } from '../../db/schema';

export const createDispatchesRoutes = (dispatchesService: DispatchesService) => {
  return new Elysia({ prefix: '/dispatches' })
    .onError(({ code, error, set }) => {
        const message = error.message;
        if (code === 'NOT_FOUND' || message.includes('NOT_FOUND') || message.includes('not found')) {
            set.status = 404;
            return { message: message.replace('NOT_FOUND: ', '') };
        }
        if (message.includes('VALIDATION_ERROR') || message.includes('is not IN_STOCK') || message.includes('invalid')) {
            set.status = 400;
            return { message: message.replace('VALIDATION_ERROR: ', '') };
        }
    })
    .post(
      '/',
      async ({ body, set }) => {
        const newDispatch = await dispatchesService.create(body);
        set.status = 201; // Created
        return newDispatch;
      },
      {
        body: createDispatchSchema,
        detail: {
          summary: 'Create a new dispatch record',
          tags: ['Dispatches'],
          responses: {
            201: t.Object({
                id: t.String(),
                deviceId: t.String(),
                customerId: t.String(),
                dispatchDate: t.String(),
                dispatchedBy: t.String(),
                location: t.Optional(t.String()),
                createdAt: t.String(),
            }),
            500: t.Object({ message: t.String(), error: t.String() })
          }
        }
      }
    )
    .get(
      '/',
      async () => {
        return dispatchesService.findAll();
      },
      {
        detail: {
          summary: 'Get all dispatch records',
          tags: ['Dispatches'],
        }
      }
    )
    .get(
      '/:id',
      async ({ params, set }) => {
        const dispatch = await dispatchesService.findById(params.id);
        if (!dispatch) {
          set.status = 404;
          return { message: 'Dispatch record not found' };
        }
        return dispatch;
      },
      {
        params: dispatchParamsSchema,
        detail: {
          summary: 'Get a dispatch record by ID',
          tags: ['Dispatches'],
          responses: {
            200: t.Object({
                id: t.String(),
                deviceId: t.String(),
                customerId: t.String(),
                dispatchDate: t.String(),
                dispatchedBy: t.String(),
                location: t.Optional(t.String()),
                createdAt: t.String(),
            }),
            404: t.Object({ message: t.String() })
          }
        }
      }
    )
    .get(
      '/:id/items',
      async ({ params }) => {
        return dispatchesService.findItemsByDispatchId(params.id);
      },
      {
        params: dispatchParamsSchema,
        detail: {
          summary: 'Get all items in a dispatch bundle',
          tags: ['Dispatches'],
        }
      }
    )
    .patch(
      '/:id',
      async ({ params, body, set }) => {
        const updated = await dispatchesService.update(params.id, body);
        if (!updated) {
          set.status = 404;
          return { message: 'Dispatch record not found' };
        }
        return updated;
      },
      {
        params: dispatchParamsSchema,
        role: ['ADMIN', 'INVENTORY_OFFICER'],
        detail: {
          summary: 'Update a dispatch record by ID',
          tags: ['Dispatches'],
        }
      }
    )
    .delete(
      '/:id',
      async ({ params, set }) => {
        const deleted = await dispatchesService.remove(params.id);
        if (!deleted) {
          set.status = 404;
          return { message: 'Dispatch record not found' };
        }
        return { message: 'Dispatch record deleted and items reverted to stock' };
      },
      {
        params: dispatchParamsSchema,
        role: ['ADMIN'],
        detail: {
          summary: 'Delete a dispatch record and revert items to stock',
          tags: ['Dispatches'],
        }
      }
    );
};
