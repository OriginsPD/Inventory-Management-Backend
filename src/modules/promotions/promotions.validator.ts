import { z } from 'zod';

export const createPromotionSchema = z.object({
  deviceId: z.string().uuid('Invalid UUID format for device ID'),
  promotionType: z.string().min(1, 'Promotion type is required'),
  promotionDate: z.string().datetime('Invalid datetime format').optional(),
  approvedBy: z.string().min(1, 'Approved By is required'),
});

export type CreatePromotionDto = z.infer<typeof createPromotionSchema>;
