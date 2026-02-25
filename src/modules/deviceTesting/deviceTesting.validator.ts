import { z } from 'zod';
import { testResultEnum } from '../../db/schema'; // Import the enum from your schema

export const startDeviceTestSchema = z.object({
  deviceId: z.string().uuid('Invalid UUID format for device ID'),
  handedTo: z.string().min(1, 'Handed To field is required'),
  authCode: z.string().optional(),
});

export const completeDeviceTestSchema = z.object({
  testId: z.string().uuid('Invalid UUID format for test ID'),
  result: z.enum(testResultEnum.enumValues, {
    errorMap: () => ({ message: 'Result must be either PASS or FAIL' })
  }),
  notes: z.string().optional(),
});

export const deviceTestParamsSchema = z.object({
  id: z.string().uuid('Invalid UUID format for test ID'),
});

export type StartDeviceTestDto = z.infer<typeof startDeviceTestSchema>;
export type CompleteDeviceTestDto = z.infer<typeof completeDeviceTestSchema>;
