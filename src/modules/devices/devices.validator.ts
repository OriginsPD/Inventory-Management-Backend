import { z } from 'zod';
import { deviceStatusEnum } from '../../db/schema'; // Import the enum from your schema

export const createDeviceSchema = z.object({
  identifier: z.string().min(1, 'Identifier is required').max(255, 'Identifier is too long'),
  modelId: z.string().uuid('Invalid UUID format for model ID'),
  carrier: z.string().optional(),
  msisdn: z.string().max(50, 'MSISDN is too long').optional(),
  activationDate: z.string().optional(),
  planExpiryDate: z.string().optional(),
  firmwareVersion: z.string().max(100).optional(),
  hardwareRevision: z.string().max(100).optional(),
  pairedDeviceId: z.string().uuid('Invalid UUID format for paired device ID').optional().nullable(),
});

export const updateDeviceSchema = z.object({
  identifier: z.string().min(1, 'Identifier is required').max(255, 'Identifier is too long').optional(),
  modelId: z.string().uuid('Invalid UUID format for model ID').optional(),
  status: z.enum(deviceStatusEnum.enumValues).optional(),
  carrier: z.string().optional(),
  msisdn: z.string().max(50, 'MSISDN is too long').optional(),
  activationDate: z.string().optional(),
  planExpiryDate: z.string().optional(),
  firmwareVersion: z.string().max(100).optional(),
  hardwareRevision: z.string().max(100).optional(),
  pairedDeviceId: z.string().uuid('Invalid UUID format for paired device ID').optional().nullable(),
});

export const deviceParamsSchema = z.object({
  id: z.string().uuid('Invalid UUID format for device ID'),
});

export const stockRefillSchema = z.object({
  modelId: z.string().uuid('Invalid UUID format for model ID'),
  quantity: z.number().int().positive('Quantity must be a positive integer').optional(),
  identifiers: z.array(z.string().min(1, 'Identifier cannot be empty')).optional(),
  pairedIdentifiers: z.array(z.string()).optional(),
  carrier: z.string().optional(),
  msisdn: z.string().max(50).optional(),
  activationDate: z.string().optional(),
  planExpiryDate: z.string().optional(),
  firmwareVersion: z.string().max(100).optional(),
  hardwareRevision: z.string().max(100).optional(),
}).refine(data => data.quantity || data.identifiers, {
  message: "Either quantity or identifiers must be provided",
  path: ["identifiers"]
});

export const bulkRelationshipSchema = z.array(z.object({
  primaryIdentifier: z.string().min(1),
  linkedIdentifier: z.string().min(1),
}));

export const bulkUploadRelationshipSchema = z.object({
  relationships: z.array(z.object({
    primaryIdentifier: z.string().min(1, 'Primary identifier is required'),
    linkedIdentifier: z.string().min(1, 'Linked identifier is required'),
  })).min(1, 'At least one relationship is required'),
  createMissing: z.boolean().default(false),
  defaultPrimaryModelId: z.string().uuid('Invalid UUID for primary model ID').optional(),
  defaultLinkedModelId: z.string().uuid('Invalid UUID for linked model ID').optional(),
}).refine(
  (data) => !data.createMissing || (data.defaultPrimaryModelId && data.defaultLinkedModelId),
  { message: 'Default model IDs for both primary and linked devices are required when createMissing is enabled', path: ['defaultPrimaryModelId'] }
);

export type CreateDeviceDto = z.infer<typeof createDeviceSchema>;
export type UpdateDeviceDto = z.infer<typeof updateDeviceSchema>;
export type StockRefillDto = z.infer<typeof stockRefillSchema>;
export type BulkRelationshipDto = z.infer<typeof bulkRelationshipSchema>;
export type BulkUploadRelationshipDto = z.infer<typeof bulkUploadRelationshipSchema>;
