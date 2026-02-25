import { z } from 'zod';
import { deviceStatusEnum } from '../../db/schema'; // Import the enum from your schema

export const createDeviceSchema = z.object({
  identifier: z.string().min(1, 'Identifier is required').max(255, 'Identifier is too long'),
  modelId: z.string().uuid('Invalid UUID format for model ID'),
  carrier: z.string().optional(),
  activationDate: z.string().optional(),
  planExpiryDate: z.string().optional(),
  firmwareVersion: z.string().max(100).optional(),
  hardwareRevision: z.string().max(100).optional(),
});

export const updateDeviceSchema = z.object({
  identifier: z.string().min(1, 'Identifier is required').max(255, 'Identifier is too long').optional(),
  modelId: z.string().uuid('Invalid UUID format for model ID').optional(),
  status: z.enum(deviceStatusEnum.enumValues).optional(),
  carrier: z.string().optional(),
  activationDate: z.string().optional(),
  planExpiryDate: z.string().optional(),
  firmwareVersion: z.string().max(100).optional(),
  hardwareRevision: z.string().max(100).optional(),
});

export const deviceParamsSchema = z.object({
  id: z.string().uuid('Invalid UUID format for device ID'),
});

export const stockRefillSchema = z.object({
  modelId: z.string().uuid('Invalid UUID format for model ID'),
  quantity: z.number().int().positive('Quantity must be a positive integer').optional(),
  identifiers: z.array(z.string().min(1, 'Identifier cannot be empty')).optional(),
  carrier: z.string().optional(),
  activationDate: z.string().optional(),
  planExpiryDate: z.string().optional(),
  firmwareVersion: z.string().max(100).optional(),
  hardwareRevision: z.string().max(100).optional(),
}).refine(data => data.quantity || data.identifiers, {
  message: "Either quantity or identifiers must be provided",
  path: ["identifiers"]
});

export type CreateDeviceDto = z.infer<typeof createDeviceSchema>;
export type UpdateDeviceDto = z.infer<typeof updateDeviceSchema>;
export type StockRefillDto = z.infer<typeof stockRefillSchema>;
