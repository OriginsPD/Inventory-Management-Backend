import { Elysia, t } from 'elysia';
import { DeviceReplacementService } from './deviceReplacement.service';
import { createDeviceReplacementSchema, deviceReplacementParamsSchema } from './deviceReplacement.validator';

export const createDeviceReplacementRoutes = (deviceReplacementService: DeviceReplacementService) => {
  return new Elysia({ prefix: '/replacement' })
    .post(
      '/',
      async ({ body, set }) => {
        try {
          const newReplacement = await deviceReplacementService.create(body);
          set.status = 201; // Created
          return newReplacement;
        } catch (error) {
          set.status = 500;
          return { message: 'Failed to create device replacement', error: (error as Error).message };
        }
      },
      {
        body: createDeviceReplacementSchema,
        detail: {
          summary: 'Create a new device replacement record',
          tags: ['Device Replacement'],
          responses: {
            201: t.Object({
                id: t.String(),
                oldDeviceId: t.String(),
                newDeviceId: t.String(),
                reason: t.String(),
                replacementDate: t.Optional(t.String()),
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
        return deviceReplacementService.findAll();
      },
      {
        detail: {
          summary: 'Get all device replacement records',
          tags: ['Device Replacement'],
        }
      }
    )
    .get(
      '/:id',
      async ({ params, set }) => {
        const replacementRecord = await deviceReplacementService.findById(params.id);
        if (!replacementRecord) {
          set.status = 404;
          return { message: 'Device replacement record not found' };
        }
        return replacementRecord;
      },
      {
        params: deviceReplacementParamsSchema,
        detail: {
          summary: 'Get a device replacement record by ID',
          tags: ['Device Replacement'],
          responses: {
            200: t.Object({
                id: t.String(),
                oldDeviceId: t.String(),
                newDeviceId: t.String(),
                reason: t.String(),
                replacementDate: t.Optional(t.String()),
                createdAt: t.String(),
            }),
            404: t.Object({ message: t.String() })
          }
        }
      }
    );
};
