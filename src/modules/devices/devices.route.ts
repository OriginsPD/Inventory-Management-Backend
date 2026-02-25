import { Elysia, t } from 'elysia';
import { DevicesService } from './devices.service';
import { createDeviceSchema, updateDeviceSchema, deviceParamsSchema, stockRefillSchema } from './devices.validator';
import { deviceStatusEnum } from '../../db/schema'; // For response types

export const createDevicesRoutes = (devicesService: DevicesService) => {
  return new Elysia({ prefix: '/devices' })
    .post(
      '/',
      async ({ body, set }) => {
        try {
          const newDevice = await devicesService.create(body);
          set.status = 201; // Created
          return newDevice;
        } catch (error) {
          console.error('Device Creation Error:', error);
          set.status = 500;
          return { message: 'Failed to create device', error: (error as Error).message };
        }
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
      async ({ params, body, set }) => {
        const updatedDevice = await devicesService.update(params.id, body);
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
      async ({ params, set }) => {
        const deletedDevice = await devicesService.remove(params.id);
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
    )
    .post(
      '/refill',
      async ({ body, set }) => {
        try {
          const createdDevices = await devicesService.refillStock(body);
          set.status = 201; // Created
          return createdDevices;
        } catch (error) {
          const err = error as Error;
          if (err.message.startsWith('VALIDATION_ERROR:')) {
              set.status = 400;
              return { message: err.message.replace('VALIDATION_ERROR: ', '') };
          }
          set.status = 500;
          return { message: 'Failed to refill stock', error: err.message };
        }
      },
      {
        body: stockRefillSchema,
        detail: {
          summary: 'Refill stock for a device model',
          tags: ['Devices'],
          responses: {
            201: t.Array(t.Object({
              id: t.String(),
              identifier: t.String(),
              modelId: t.String(),
              status: t.Enum(deviceStatusEnum),
              createdAt: t.String(),
              updatedAt: t.String(),
              deletedAt: t.Optional(t.String())
            })),
            500: t.Object({ message: t.String(), error: t.String() })
          }
        }
      }
    );
};
