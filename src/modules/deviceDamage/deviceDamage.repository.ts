import { db } from '../../db';
import { deviceDamage } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { CreateDeviceDamageDto } from './deviceDamage.validator';

export class DeviceDamageRepository {
  async create(data: CreateDeviceDamageDto, tx: any = db) {
    const [newDamageRecord] = await tx.insert(deviceDamage).values({
      ...data,
      reportedDate: data.reportedDate ? new Date(data.reportedDate) : new Date(), // Set to current date if not provided
    }).returning();
    return newDamageRecord;
  }

  async findAll(tx: any = db) {
    return await tx.select().from(deviceDamage);
  }

  async findById(id: string, tx: any = db) {
    const [damageRecord] = await tx.select().from(deviceDamage).where(eq(deviceDamage.id, id)).limit(1);
    return damageRecord;
  }
}
