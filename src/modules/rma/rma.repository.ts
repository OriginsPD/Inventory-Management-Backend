import { db } from '../../db';
import { deviceRma } from '../../db/schema';
import { eq, desc } from 'drizzle-orm';
import { CreateRmaDto } from './rma.validator';

export class RmaRepository {
  async create(data: CreateRmaDto, tx: any = db) {
    const [newRma] = await tx.insert(deviceRma).values({
      ...data,
      rmaDate: new Date(data.rmaDate),
    }).returning();
    return newRma;
  }

  async findAll(tx: any = db) {
    return await tx.select().from(deviceRma).orderBy(desc(deviceRma.createdAt));
  }

  async findById(id: string, tx: any = db) {
    const [rma] = await tx.select().from(deviceRma).where(eq(deviceRma.id, id)).limit(1);
    return rma;
  }

  async findByDeviceId(deviceId: string, tx: any = db) {
    return await tx.select().from(deviceRma).where(eq(deviceRma.deviceId, deviceId));
  }
}
