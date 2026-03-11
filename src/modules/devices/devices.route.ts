import { Elysia, t } from 'elysia';
import { DevicesService } from './devices.service';
import { createDeviceSchema, updateDeviceSchema, deviceParamsSchema, stockRefillSchema, bulkRelationshipSchema, bulkUploadRelationshipSchema } from './devices.validator';
import { deviceStatusEnum, assetTypeEnum } from '../../db/schema'; // For response types

export const createDevicesRoutes = (devicesService: DevicesService) => {
  return new Elysia({ prefix: '/devices' })
    .onError(({ code, error, set }) => {
        const message = error.message;
        if (code === 'NOT_FOUND' || message.includes('NOT_FOUND') || message.includes('not found')) {
            set.status = 404;
            return { message: message.replace('NOT_FOUND: ', '') };
        }
        if (message.includes('VALIDATION_ERROR') || message.includes('already') || message.includes('must be') || message.includes('invalid')) {
            set.status = 400;
            return { message: message.replace('VALIDATION_ERROR: ', '') };
        }
    })
    .post(
      '/relationships/bulk',
      async ({ body, set }) => {
        const results = await devicesService.createBulkRelationships(body);
        set.status = 200;
        return results;
      },
      {
        body: bulkRelationshipSchema,
        detail: {
          summary: 'Bulk create device relationships',
          tags: ['Devices'],
        }
      }
    )
    .post(
      '/relationships/bulk-upload',
      async ({ body, set, user }) => {
        const report = await devicesService.bulkUploadWithRelationships(
          body,
          (user as any)?.name || (user as any)?.email || 'System'
        );
        set.status = 200;
        return report;
      },
      {
        body: bulkUploadRelationshipSchema,
        detail: {
          summary: 'Bulk upload with automatic relationship linking',
          description: 'Upload device identifier pairs to create relationships. Optionally creates missing devices.',
          tags: ['Devices'],
        }
      }
    )
    .get(
      '/:id/relationships',
      async ({ params }) => {
        return devicesService.getRelationships(params.id);
      },
      {
        params: deviceParamsSchema,
        detail: {
          summary: 'Get all relationships for a device',
          tags: ['Devices'],
        }
      }
    )
    .post(
      '/',
      async ({ body, set, user }) => {
        const newDevice = await devicesService.create(body, (user as any)?.name || (user as any)?.email || 'System');
        set.status = 201; // Created
        return newDevice;
      },
      {
        body: createDeviceSchema,
        detail: {
          summary: 'Create a new device',
          tags: ['Devices'],
          responses: {
            201: t.Object({
              id: t.String(),
              identifier: t.String(),
              modelId: t.String(),
              status: t.Enum(deviceStatusEnum),
              carrier: t.Optional(t.String()),
              activationDate: t.Optional(t.Union([t.String(), t.Null()])),
              planExpiryDate: t.Optional(t.Union([t.String(), t.Null()])),
              createdAt: t.Any(),
              updatedAt: t.Any(),
              deletedAt: t.Optional(t.Any())
            }),
            500: t.Object({ message: t.String(), error: t.String() })
          }
        }
      }
    )
    .get(
      '/',
      async () => {
        return devicesService.findAll();
      },
      {
        detail: {
          summary: 'Get all devices',
          tags: ['Devices'],
        }
      }
    )
    .post(
      '/refill',
      async ({ body, set, user }) => {
        const report = await devicesService.refillStock(body, (user as any)?.name || (user as any)?.email || 'System');
        set.status = 201; // Created
        return report;
      },
      {
        body: stockRefillSchema,
        detail: {
          summary: 'Refill stock for a device model',
          tags: ['Devices'],
          responses: {
            201: t.Object({
              totalRows: t.Number(),
              devicesCreated: t.Number(),
              rowsSkipped: t.Number(),
              errors: t.Array(t.String())
            }),
            500: t.Object({ message: t.String(), error: t.String() })
          }
        }
      }
    )
    .get(
      '/:id',
      async ({ params, set }) => {
        const device = await devicesService.findById(params.id);
        if (!device) {
          set.status = 404;
          return { message: 'Device not found' };
        }
        return device;
      },
      {
        params: deviceParamsSchema,
        detail: {
          summary: 'Get a device by ID',
          tags: ['Devices'],
          responses: {
            200: t.Object({
              id: t.String(),
              identifier: t.String(),
              modelId: t.String(),
              status: t.Enum(deviceStatusEnum),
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
        const updatedDevice = await devicesService.update(params.id, body, (user as any)?.name || (user as any)?.email || 'System');
        if (!updatedDevice) {
          set.status = 404;
          return { message: 'Device not found' };
        }
        return updatedDevice;
      },
      {
        params: deviceParamsSchema,
        body: updateDeviceSchema,
        detail: {
          summary: 'Update a device by ID',
          tags: ['Devices'],
          responses: {
            200: t.Object({
              id: t.String(),
              identifier: t.String(),
              modelId: t.String(),
              status: t.Enum(deviceStatusEnum),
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
        const deletedDevice = await devicesService.remove(params.id, (user as any)?.name || (user as any)?.email || 'System');
        if (!deletedDevice) {
          set.status = 404;
          return { message: 'Device not found or already deleted' };
        }
        return { message: 'Device soft deleted successfully' };
      },
      {
        params: deviceParamsSchema,
        detail: {
          summary: 'Soft delete a device by ID',
          tags: ['Devices'],
          responses: {
            200: t.Object({ message: t.String() }),
            404: t.Object({ message: t.String() })
          }
        }
      }
    );
};
