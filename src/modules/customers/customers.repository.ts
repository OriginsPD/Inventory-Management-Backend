import { db } from '../../db';
import { customers } from '../../db/schema';
import { and, eq, isNull } from 'drizzle-orm';
import { CreateCustomerDto, UpdateCustomerDto } from './customers.validator';

export class CustomersRepository {
  async create(data: CreateCustomerDto, tx: any = db) {
    const [newCustomer] = await tx.insert(customers).values(data).returning();
    return newCustomer;
  }

  async findAll(tx: any = db) {
    return await tx.select().from(customers).where(isNull(customers.deletedAt));
  }

  async findById(id: string, tx: any = db) {
    const [customer] = await tx.select().from(customers).where(and(eq(customers.id, id), isNull(customers.deletedAt))).limit(1);
    return customer;
  }

  async update(id: string, data: UpdateCustomerDto, tx: any = db) {
    const [updatedCustomer] = await tx.update(customers).set(data).where(eq(customers.id, id)).returning();
    return updatedCustomer;
  }

  async remove(id: string, tx: any = db) {
    // Soft delete
    const [deletedCustomer] = await tx.update(customers).set({ deletedAt: new Date() }).where(eq(customers.id, id)).returning();
    return deletedCustomer;
  }
}
