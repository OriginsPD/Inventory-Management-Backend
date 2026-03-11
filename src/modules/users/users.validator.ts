import { z } from 'zod';
import { userRoleEnum } from '../../db/schema';

export const updateUserRoleSchema = z.object({
  role: z.enum(userRoleEnum.enumValues),
});

export const userParamsSchema = z.object({
  id: z.string().min(1, 'User ID is required'),
});

export type UpdateUserRoleDto = z.infer<typeof updateUserRoleSchema>;
