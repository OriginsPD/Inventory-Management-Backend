import { db } from '../../db';
import { devices, deviceModels } from '../../db/schema';
import { eq, isNull, sql } from 'drizzle-orm';
import { CreateDeviceDto, UpdateDeviceDto } from './devices.validator';

export class DevicesRepository {
  async create(data: CreateDeviceDto, tx: any = db) {
    try {
        // Prepare data for manual raw insertion or carefully typed insert
        const { activationDate, planExpiryDate, ...rest } = data;
        
        const [inserted] = await tx.insert(devices).values({
            ...rest,
            activationDate: activationDate ? sql`${activationDate}::timestamp` : null,
            planExpiryDate: planExpiryDate ? sql`${planExpiryDate}::timestamp` : null,
        }).returning();
        
        if (!inserted) {
            throw new Error("Failed to insert device - no row returned.");
        }

        // Fetch with join to get modelName
        const [newDevice] = await tx
          .select({
            id: devices.id,
            identifier: devices.identifier,
            status: devices.status,
            modelId: devices.modelId,
            modelName: deviceModels.name,
            brand: deviceModels.brand,
            carrier: devices.carrier,
            activationDate: sql<string>`${devices.activationDate}::text`,
            planExpiryDate: sql<string>`${devices.planExpiryDate}::text`,
            firmwareVersion: devices.firmwareVersion,
            hardwareRevision: devices.hardwareRevision,
            createdAt: devices.createdAt,
            updatedAt: devices.updatedAt,
          })
          .from(devices)
          .leftJoin(deviceModels, eq(devices.modelId, deviceModels.id))
          .where(eq(devices.id, inserted.id))
          .limit(1);
          
        return newDevice;
    } catch (error) {
        console.error("Repository: Create Device Error", error);
        throw error;
    }
  }

  async createMany(data: any[], tx: any = db) {
    return await tx.insert(devices).values(data).returning();
  }

  async findAll(tx: any = db) {
    return await tx
      .select({
        id: devices.id,
        identifier: devices.identifier,
        status: devices.status,
        modelId: devices.modelId,
        modelName: deviceModels.name,
        brand: deviceModels.brand,
        carrier: devices.carrier,
        activationDate: sql<string>`${devices.activationDate}::text`,
        planExpiryDate: sql<string>`${devices.planExpiryDate}::text`,
        firmwareVersion: devices.firmwareVersion,
        hardwareRevision: devices.hardwareRevision,
        createdAt: devices.createdAt,
        updatedAt: devices.updatedAt,
      })
      .from(devices)
      .leftJoin(deviceModels, eq(devices.modelId, deviceModels.id))
      .where(isNull(devices.deletedAt));
  }

  async findById(id: string, tx: any = db) {
    const [device] = await tx.select().from(devices).where(eq(devices.id, id)).limit(1);
    return device;
  }

  async findByIdentifiers(ids: string[], tx: any = db) {
    if (ids.length === 0) return [];
    return await tx.select({ identifier: devices.identifier }).from(devices).where(sql`${devices.identifier} IN ${ids}`);
  }

  async update(id: string, data: UpdateDeviceDto, tx: any = db) {
    const { activationDate, planExpiryDate, ...rest } = data;
    const [updatedDevice] = await tx
        .update(devices)
        .set({
            ...rest,
            ...(activationDate !== undefined && { activationDate: activationDate ? sql`${activationDate}::timestamp` : null }),
            ...(planExpiryDate !== undefined && { planExpiryDate: planExpiryDate ? sql`${planExpiryDate}::timestamp` : null }),
        })
        .where(eq(devices.id, id))
        .returning();
    return updatedDevice;
  }

  async remove(id: string, tx: any = db) {
    // Soft delete
    const [deletedDevice] = await tx.update(devices).set({ deletedAt: new Date() }).where(eq(devices.id, id)).returning();
    return deletedDevice;
  }
}
