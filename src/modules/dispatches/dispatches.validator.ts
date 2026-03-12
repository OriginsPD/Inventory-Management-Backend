import { z } from 'zod';

export const createDispatchSchema = z.object({
  deviceId: z.string().uuid().optional(), // Legacy support
  deviceIds: z.array(z.string().uuid()).min(1, 'At least one device is required').optional(),
  customerId: z.string().uuid('Invalid Customer ID'),
  dispatchDate: z.string().datetime('Invalid datetime format'),
  installationDate: z.string().datetime('Invalid datetime format').optional(),
  dispatchedBy: z.string().min(1, 'Dispatched By is required'),
  location: z.string().optional(),
  subscriptionType: z.enum(['B2C', 'B2B']).optional(),
  signOffPath: z.string().optional(),
  notes: z.string().optional(),
}).refine(data => data.deviceId || (data.deviceIds && data.deviceIds.length > 0), {
  message: "Either deviceId or deviceIds must be provided",
  path: ["deviceIds"]
});

export const dispatchParamsSchema = z.object({
  id: z.string().uuid('Invalid dispatch ID format'),
});

export type CreateDispatchDto = z.infer<typeof createDispatchSchema>;
