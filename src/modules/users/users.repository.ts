import { db } from '../../db';
import { users } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { UpdateUserRoleDto } from './users.validator';

export class UsersRepository {
  async findAll(tx: any = db) {
    return await tx.select().from(users);
  }

  async findById(id: string, tx: any = db) {
    const [user] = await tx.select().from(users).where(eq(users.id, id)).limit(1);
    return user;
  }

  async updateRole(id: string, data: UpdateUserRoleDto, tx: any = db) {
    const [updated] = await tx.update(users).set({ role: data.role, updatedAt: new Date() }).where(eq(users.id, id)).returning();
    return updated;
  }
}
