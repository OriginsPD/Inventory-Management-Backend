import { db } from '../../db';
import { dispatches } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { CreateDispatchDto } from './dispatches.validator';

// For findItemsByDispatchId
import { dispatchItems, devices } from '../../db/schema';

export class DispatchesRepository {
  async create(data: CreateDispatchDto, tx: any = db) {
    const [newDispatch] = await tx.insert(dispatches).values({
      ...data,
      dispatchDate: new Date(data.dispatchDate),
    }).returning();
    return newDispatch;
  }

  async findAll(tx: any = db) {
    return await tx.select().from(dispatches);
  }

  async findById(id: string, tx: any = db) {
    const [dispatch] = await tx.select().from(dispatches).where(eq(dispatches.id, id)).limit(1);
    return dispatch;
  }

  async findItemsByDispatchId(dispatchId: string, tx: any = db) {
    return await tx
        .select({
            id: devices.id,
            identifier: devices.identifier,
            status: devices.status
        })
        .from(dispatchItems)
        .leftJoin(devices, eq(dispatchItems.deviceId, devices.id))
        .where(eq(dispatchItems.dispatchId, dispatchId));
  }

  async update(id: string, data: any, tx: any = db) {
    const [updatedDispatch] = await tx.update(dispatches).set(data).where(eq(dispatches.id, id)).returning();
    return updatedDispatch;
  }

  async remove(id: string, tx: any = db) {
    const [deletedDispatch] = await tx.delete(dispatches).where(eq(dispatches.id, id)).returning();
    return deletedDispatch;
  }
}
