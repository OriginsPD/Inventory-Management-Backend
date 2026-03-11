import { z } from 'zod';
import { assetTypeEnum } from '../../db/schema';

export const createDeviceModelSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  brand: z.string().min(1, 'Brand is required'),
  category: z.string().optional(),
  assetType: z.enum(assetTypeEnum.enumValues).default('TRACKER'),
  minStock: z.number().int().min(0).default(0),
});

export const updateDeviceModelSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  brand: z.string().min(1, 'Brand is required').optional(),
  category: z.string().optional(),
  assetType: z.enum(assetTypeEnum.enumValues).optional(),
  minStock: z.number().int().min(0).optional(),
});

export const deviceModelParamsSchema = z.object({
  id: z.string().uuid('Invalid UUID format for device model ID'),
});

export type CreateDeviceModelDto = z.infer<typeof createDeviceModelSchema>;
export type UpdateDeviceModelDto = z.infer<typeof updateDeviceModelSchema>;
