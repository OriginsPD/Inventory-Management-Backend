import { db } from '../../db';
import { deviceTesting } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { StartDeviceTestDto, CompleteDeviceTestDto } from './deviceTesting.validator';

export class DeviceTestingRepository {
  async create(data: StartDeviceTestDto & { testDate: Date }, tx: any = db) {
    const [newTest] = await tx.insert(deviceTesting).values(data).returning();
    return newTest;
  }

  async findAll(tx: any = db) {
    return await tx.select().from(deviceTesting);
  }

  async findById(id: string, tx: any = db) {
    const [test] = await tx.select().from(deviceTesting).where(eq(deviceTesting.id, id)).limit(1);
    return test;
  }

  async update(id: string, data: { result: CompleteDeviceTestDto['result']; notes?: string }, tx: any = db) {
    const [updatedTest] = await tx.update(deviceTesting).set(data).where(eq(deviceTesting.id, id)).returning();
    return updatedTest;
  }
}
