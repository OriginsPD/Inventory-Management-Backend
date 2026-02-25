import { Elysia, t } from 'elysia';
import { DeviceDamageService } from './deviceDamage.service';
import { createDeviceDamageSchema, deviceDamageParamsSchema } from './deviceDamage.validator';

export const createDeviceDamageRoutes = (deviceDamageService: DeviceDamageService) => {
  return new Elysia({ prefix: '/damage' })
    .post(
      '/',
      async ({ body, set }) => {
        try {
          const newDamageRecord = await deviceDamageService.create(body);
          set.status = 201; // Created
          return newDamageRecord;
        } catch (error) {
          set.status = 500;
          return { message: 'Failed to log device damage', error: (error as Error).message };
        }
      },
      {
        body: createDeviceDamageSchema,
        detail: {
          summary: 'Log new device damage',
          tags: ['Device Damage'],
          responses: {
            201: t.Object({
                id: t.String(),
                deviceId: t.String(),
                issueDescription: t.String(),
                reportedBy: t.Optional(t.String()),
                reportedDate: t.Optional(t.String()),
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
        return deviceDamageService.findAll();
      },
      {
        detail: {
          summary: 'Get all device damage records',
          tags: ['Device Damage'],
        }
      }
    )
    .get(
      '/:id',
      async ({ params, set }) => {
        const damageRecord = await deviceDamageService.findById(params.id);
        if (!damageRecord) {
          set.status = 404;
          return { message: 'Device damage record not found' };
        }
        return damageRecord;
      },
      {
        params: deviceDamageParamsSchema,
        detail: {
          summary: 'Get a device damage record by ID',
          tags: ['Device Damage'],
          responses: {
            200: t.Object({
                id: t.String(),
                deviceId: t.String(),
                issueDescription: t.String(),
                reportedBy: t.Optional(t.String()),
                reportedDate: t.Optional(t.String()),
                createdAt: t.String(),
            }),
            404: t.Object({ message: t.String() })
          }
        }
      }
    );
};
