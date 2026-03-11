import { Elysia, t } from 'elysia';
import { DeviceModelsService } from './deviceModels.service';
import { createDeviceModelSchema, updateDeviceModelSchema, deviceModelParamsSchema } from './deviceModels.validator';

export const createDeviceModelsRoutes = (deviceModelsService: DeviceModelsService) => {
  return new Elysia({ prefix: '/device-models' })
    .post(
      '/',
      async ({ body, set, user }) => {
        try {
          const newModel = await deviceModelsService.create(body, (user as any)?.name || (user as any)?.email || 'System');
          set.status = 201; // Created
          return newModel;
        } catch (error) {
          set.status = 500;
          return { message: 'Failed to create device model', error: (error as Error).message };
        }
      },
      {
        body: createDeviceModelSchema,
        role: ['ADMIN', 'INVENTORY_OFFICER'],
        detail: {
          summary: 'Create a new device model',
          tags: ['Device Models'],
          responses: {
            201: t.Object({
              id: t.String(),
              name: t.String(),
              brand: t.String(),
              category: t.Optional(t.String()),
              createdAt: t.String(),
              updatedAt: t.String(),
              deletedAt: t.Optional(t.String())
            }),
            500: t.Object({ message: t.String(), error: t.String() })
          }
        }
      }
    )
    .get(
      '/',
      async () => {
        return deviceModelsService.findAll();
      },
      {
        role: ['ADMIN', 'INVENTORY_OFFICER', 'VIEWER'],
        detail: {
          summary: 'Get all device models',
          tags: ['Device Models'],
        }
      }
    )
    .get(
      '/:id',
      async ({ params, set }) => {
        const model = await deviceModelsService.findById(params.id);
        if (!model) {
          set.status = 404;
          return { message: 'Device model not found' };
        }
        return model;
      },
      {
        params: deviceModelParamsSchema,
        role: ['ADMIN', 'INVENTORY_OFFICER', 'VIEWER'],
        detail: {
          summary: 'Get a device model by ID',
          tags: ['Device Models'],
          responses: {
            200: t.Object({
              id: t.String(),
              name: t.String(),
              brand: t.String(),
              category: t.Optional(t.String()),
              createdAt: t.String(),
              updatedAt: t.String(),
              deletedAt: t.Optional(t.String())
            }),
            404: t.Object({ message: t.String() })
          }
        }
      }
    )
    .patch(
      '/:id',
      async ({ params, body, set, user }) => {
        const updatedModel = await deviceModelsService.update(params.id, body, (user as any)?.name || (user as any)?.email || 'System');
        if (!updatedModel) {
          set.status = 404;
          return { message: 'Device model not found' };
        }
        return updatedModel;
      },
      {
        params: deviceModelParamsSchema,
        body: updateDeviceModelSchema,
        role: ['ADMIN', 'INVENTORY_OFFICER'],
        detail: {
          summary: 'Update a device model by ID',
          tags: ['Device Models'],
          responses: {
            200: t.Object({
              id: t.String(),
              name: t.String(),
              brand: t.String(),
              category: t.Optional(t.String()),
              createdAt: t.String(),
              updatedAt: t.String(),
              deletedAt: t.Optional(t.String())
            }),
            404: t.Object({ message: t.String() })
          }
        }
      }
    )
    .delete(
      '/:id',
      async ({ params, set, user }) => {
        const deletedModel = await deviceModelsService.remove(params.id, (user as any)?.name || (user as any)?.email || 'System');
        if (!deletedModel) {
          set.status = 404;
          return { message: 'Device model not found or already deleted' };
        }
        return { message: 'Device model soft deleted successfully' };
      },
      {
        params: deviceModelParamsSchema,
        role: ['ADMIN'],
        detail: {
          summary: 'Soft delete a device model by ID',
          tags: ['Device Models'],
          responses: {
            200: t.Object({ message: t.String() }),
            404: t.Object({ message: t.String() })
          }
        }
      }
    );
};
