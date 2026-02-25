import { z } from 'zod';

export const createDeviceDamageSchema = z.object({
  deviceId: z.string().uuid('Invalid UUID format for device ID'),
  issueDescription: z.string().min(1, 'Issue description is required'),
  reportedBy: z.string().optional(),
  reportedDate: z.string().datetime('Invalid datetime format for reported date (ISO 8601 expected)').optional(),
});

export const deviceDamageParamsSchema = z.object({
  id: z.string().uuid('Invalid UUID format for device damage ID'),
});

export type CreateDeviceDamageDto = z.infer<typeof createDeviceDamageSchema>;
