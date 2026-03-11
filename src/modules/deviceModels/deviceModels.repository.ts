import { db } from '../../db';
import { deviceModels } from '../../db/schema';
import { and, eq, isNull } from 'drizzle-orm';
import { CreateDeviceModelDto, UpdateDeviceModelDto } from './deviceModels.validator';

export class DeviceModelsRepository {
  async create(data: CreateDeviceModelDto, tx: any = db) {
    const [newModel] = await tx.insert(deviceModels).values(data).returning();
    return newModel;
  }

  async findAll(tx: any = db) {
    return await tx.select().from(deviceModels).where(isNull(deviceModels.deletedAt));
  }

  async findById(id: string, tx: any = db) {
    const [model] = await tx.select().from(deviceModels).where(and(eq(deviceModels.id, id), isNull(deviceModels.deletedAt))).limit(1);
    return model;
  }

  async update(id: string, data: UpdateDeviceModelDto, tx: any = db) {
    const [updatedModel] = await tx.update(deviceModels).set(data).where(eq(deviceModels.id, id)).returning();
    return updatedModel;
  }

  async remove(id: string, tx: any = db) {
    // Soft delete
    const [deletedModel] = await tx.update(deviceModels).set({ deletedAt: new Date() }).where(eq(deviceModels.id, id)).returning();
    return deletedModel;
  }
}
