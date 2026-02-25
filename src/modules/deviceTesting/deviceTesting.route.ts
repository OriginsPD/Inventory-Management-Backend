import { Elysia, t } from 'elysia';
import { DeviceTestingService } from './deviceTesting.service';
import { startDeviceTestSchema, completeDeviceTestSchema, deviceTestParamsSchema } from './deviceTesting.validator';
import { deviceStatusEnum, testResultEnum } from '../../db/schema'; // For response types

export const createDeviceTestingRoutes = (deviceTestingService: DeviceTestingService) => {
  return new Elysia({ prefix: '/testing' })
    .post(
      '/start',
      async ({ body, set }) => {
        try {
          const newTest = await deviceTestingService.startTest(body);
          set.status = 201; // Created
          return newTest;
        } catch (error) {
          set.status = 500;
          return { message: 'Failed to start device test', error: (error as Error).message };
        }
      },
      {
        body: startDeviceTestSchema,
        detail: {
          summary: 'Start a new device test',
          tags: ['Device Testing'],
          responses: {
            201: t.Object({
                id: t.String(),
                deviceId: t.String(),
                authCode: t.Optional(t.String()),
                handedTo: t.String(),
                testDate: t.String(),
                result: t.Optional(t.Enum(testResultEnum)), // Result is null initially
                notes: t.Optional(t.String()),
                createdAt: t.String(),
            }),
            500: t.Object({ message: t.String(), error: t.String() })
          }
        }
      }
    )
    .post(
      '/complete',
      async ({ body, set }) => {
        try {
          const completedTest = await deviceTestingService.completeTest(body);
          return completedTest;
        } catch (error) {
          set.status = 500;
          return { message: 'Failed to complete device test', error: (error as Error).message };
        }
      },
      {
        body: completeDeviceTestSchema,
        detail: {
          summary: 'Complete an ongoing device test',
          tags: ['Device Testing'],
          responses: {
            200: t.Object({
                id: t.String(),
                deviceId: t.String(),
                authCode: t.Optional(t.String()),
                handedTo: t.String(),
                testDate: t.String(),
                result: t.Enum(testResultEnum),
                notes: t.Optional(t.String()),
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
        return deviceTestingService.findAll();
      },
      {
        detail: {
          summary: 'Get all device test records',
          tags: ['Device Testing'],
        }
      }
    )
    .get(
      '/:id',
      async ({ params, set }) => {
        const testRecord = await deviceTestingService.findById(params.id);
        if (!testRecord) {
          set.status = 404;
          return { message: 'Device test record not found' };
        }
        return testRecord;
      },
      {
        params: deviceTestParamsSchema,
        detail: {
          summary: 'Get a device test record by ID',
          tags: ['Device Testing'],
          responses: {
            200: t.Object({
                id: t.String(),
                deviceId: t.String(),
                authCode: t.Optional(t.String()),
                handedTo: t.String(),
                testDate: t.String(),
                result: t.Optional(t.Enum(testResultEnum)),
                notes: t.Optional(t.String()),
                createdAt: t.String(),
            }),
            404: t.Object({ message: t.String() })
          }
        }
      }
    );
};
