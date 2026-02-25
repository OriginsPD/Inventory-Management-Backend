import { Elysia } from 'elysia';
import { auth } from '../lib/auth';

export const authMiddleware = new Elysia()
  .derive(async ({ request }) => {
    const session = await auth.getSession({
        request
    });

    if (!session) {
      return {
        user: null,
        session: null
      };
    }

    return {
      user: session.user,
      session: session.session
    };
  })
  .macro(({ onBeforeHandle }) => ({
    role(role: 'ADMIN' | 'INVENTORY_OFFICER' | 'VIEWER' | ('ADMIN' | 'INVENTORY_OFFICER' | 'VIEWER')[]) {
      onBeforeHandle(({ user, set }) => {
        if (!user) {
          set.status = 401;
          return { message: 'Unauthorized' };
        }

        const roles = Array.isArray(role) ? role : [role];
        if (!roles.includes(user.role as any)) {
          set.status = 403;
          return { message: 'Forbidden: Insufficient permissions' };
        }
      });
    },
  }));
