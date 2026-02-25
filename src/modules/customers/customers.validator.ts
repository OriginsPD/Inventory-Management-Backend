import { z } from 'zod';

export const createCustomerSchema = z.object({
  name: z.string().min(1, 'Customer name is required'),
  phone: z.string().optional(),
  email: z.string().email('Invalid email format').optional().or(z.literal('')), // Allow empty string for optional email
});

export const updateCustomerSchema = z.object({
  name: z.string().min(1, 'Customer name is required').optional(),
  phone: z.string().optional(),
  email: z.string().email('Invalid email format').optional().or(z.literal('')), // Allow empty string for optional email
});

export const customerParamsSchema = z.object({
  id: z.string().uuid('Invalid UUID format for customer ID'),
});

export type CreateCustomerDto = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerDto = z.infer<typeof updateCustomerSchema>;
