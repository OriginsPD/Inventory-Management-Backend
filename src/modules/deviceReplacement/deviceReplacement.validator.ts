import { z } from 'zod';

export const createDeviceReplacementSchema = z.object({
  oldDeviceId: z.string().uuid('Invalid UUID format for old device ID'),
  newDeviceId: z.string().uuid('Invalid UUID format for new device ID'),
  reason: z.string().min(1, 'Reason for replacement is required'),
  replacementDate: z.string().datetime('Invalid datetime format for replacement date (ISO 8601 expected)').optional(),
});

export const deviceReplacementParamsSchema = z.object({
  id: z.string().uuid('Invalid UUID format for device replacement ID'),
});

export type CreateDeviceReplacementDto = z.infer<typeof createDeviceReplacementSchema>;
