import { z } from 'zod';

export const createRmaSchema = z.object({
  deviceId: z.string().uuid('Invalid device ID'),
  reason: z.string().min(1, 'Reason is required'),
  vendorReference: z.string().optional(),
  returnedBy: z.string().min(1, 'Returned by is required'),
  rmaDate: z.string().datetime(),
});

export const rmaParamsSchema = z.object({
  id: z.string().uuid('Invalid RMA ID'),
});

export type CreateRmaDto = z.infer<typeof createRmaSchema>;
