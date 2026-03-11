import { Elysia, t } from 'elysia';
import { UsersService } from './users.service';
import { updateUserRoleSchema } from './users.validator';

export const createUsersRoutes = (usersService: UsersService) => {
  return new Elysia({ prefix: '/users' })
    .get('/', async () => {
      return usersService.findAll();
    }, {
      role: 'ADMIN',
      detail: { summary: 'List all users', tags: ['Users'] },
    })
    .get('/:id', async ({ params, set }) => {
      const user = await usersService.findById(params.id);
      if (!user) { set.status = 404; return { message: 'User not found' }; }
      return user;
    }, {
      params: t.Object({ id: t.String() }),
      role: 'ADMIN',
      detail: { summary: 'Get user by ID', tags: ['Users'] },
    })
    .patch('/:id/role', async ({ params, body, set, user }) => {
      const updated = await usersService.updateRole(
        params.id, body,
        (user as any)?.name || (user as any)?.email || 'System'
      );
      if (!updated) { set.status = 404; return { message: 'User not found' }; }
      return updated;
    }, {
      params: t.Object({ id: t.String() }),
      body: updateUserRoleSchema,
      role: 'ADMIN',
      detail: { summary: 'Update user role', tags: ['Users'] },
    });
};
