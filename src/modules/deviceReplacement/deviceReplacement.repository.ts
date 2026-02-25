import { db } from '../../db';
import { deviceReplacements } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { CreateDeviceReplacementDto } from './deviceReplacement.validator';

export class DeviceReplacementRepository {
  async create(data: CreateDeviceReplacementDto, tx: any = db) {
    const [newReplacementRecord] = await tx.insert(deviceReplacements).values({
      ...data,
      replacementDate: data.replacementDate ? new Date(data.replacementDate) : new Date(), // Set to current date if not provided
    }).returning();
    return newReplacementRecord;
  }

  async findAll(tx: any = db) {
    return await tx.select().from(deviceReplacements);
  }

  async findById(id: string, tx: any = db) {
    const [replacementRecord] = await tx.select().from(deviceReplacements).where(eq(deviceReplacements.id, id)).limit(1);
    return replacementRecord;
  }
}
