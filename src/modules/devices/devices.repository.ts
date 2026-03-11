import { db } from '../../db';
import { devices, deviceModels } from '../../db/schema';
import { and, eq, isNull, sql, inArray } from 'drizzle-orm';
import { CreateDeviceDto, UpdateDeviceDto } from './devices.validator';

export class DevicesRepository {
  async create(data: CreateDeviceDto, tx: any = db) {
    try {
        // 1. Check if identifier already exists (including soft-deleted)
        const [existing] = await tx
            .select()
            .from(devices)
            .where(eq(devices.identifier, data.identifier))
            .limit(1);

        if (existing) {
            // REVIVE LOGIC: If it exists, clear deletedAt and update other fields
            const { activationDate, planExpiryDate, ...rest } = data;
            const updateData: any = { 
                ...rest, 
                deletedAt: null, 
                updatedAt: new Date(),
                status: 'IN_STOCK' 
            };
            
            if (activationDate) updateData.activationDate = sql`${activationDate}::timestamp`;
            if (planExpiryDate) updateData.planExpiryDate = sql`${planExpiryDate}::timestamp`;

            await tx.update(devices).set(updateData).where(eq(devices.id, existing.id));
            
            // Re-fetch to return with model info
            return this.findById(existing.id, tx);
        }

        // 2. Normal creation if not exists
        const { activationDate, planExpiryDate, ...rest } = data;
        const insertData: any = { ...rest };
        if (activationDate) {
          insertData.activationDate = sql`${activationDate}::timestamp`;
        }
        if (planExpiryDate) {
          insertData.planExpiryDate = sql`${planExpiryDate}::timestamp`;
        }

        const [inserted] = await tx.insert(devices).values(insertData).returning();
        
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
            assetType: deviceModels.assetType,
            carrier: devices.carrier,
            activationDate: sql<string>`${devices.activationDate}::text`,
            planExpiryDate: sql<string>`${devices.planExpiryDate}::text`,
            firmwareVersion: devices.firmwareVersion,
            hardwareRevision: devices.hardwareRevision,
            pairedDeviceId: devices.pairedDeviceId,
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
    const formattedData = data.map(item => {
        const { activationDate, planExpiryDate, ...rest } = item;
        // Strip undefined values so Drizzle ORM does not attempt to bind them
        // as query parameters in the batch INSERT (undefined ≠ null in the
        // pg wire protocol and can cause errors in Drizzle v0.45 batch inserts).
        const cleanRest = Object.fromEntries(
            Object.entries(rest).filter(([, v]) => v !== undefined)
        );
        return {
            ...cleanRest,
            activationDate: activationDate ? sql`${activationDate}::timestamp` : null,
            planExpiryDate: planExpiryDate ? sql`${planExpiryDate}::timestamp` : null,
        };
    });
    return await tx.insert(devices).values(formattedData).returning();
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
        assetType: deviceModels.assetType,
        carrier: devices.carrier,
        activationDate: sql<string>`${devices.activationDate}::text`,
        planExpiryDate: sql<string>`${devices.planExpiryDate}::text`,
        firmwareVersion: devices.firmwareVersion,
        hardwareRevision: devices.hardwareRevision,
        pairedDeviceId: devices.pairedDeviceId,
        createdAt: devices.createdAt,
        updatedAt: devices.updatedAt,
      })
      .from(devices)
      .leftJoin(deviceModels, eq(devices.modelId, deviceModels.id))
      .where(isNull(devices.deletedAt));
  }

  async findById(id: string, tx: any = db) {
    const [device] = await tx
      .select({
        id: devices.id,
        identifier: devices.identifier,
        status: devices.status,
        modelId: devices.modelId,
        modelName: deviceModels.name,
        brand: deviceModels.brand,
        assetType: deviceModels.assetType,
        carrier: devices.carrier,
        activationDate: sql<string>`${devices.activationDate}::text`,
        planExpiryDate: sql<string>`${devices.planExpiryDate}::text`,
        firmwareVersion: devices.firmwareVersion,
        hardwareRevision: devices.hardwareRevision,
        pairedDeviceId: devices.pairedDeviceId,
        createdAt: devices.createdAt,
        updatedAt: devices.updatedAt,
      })
      .from(devices)
      .leftJoin(deviceModels, eq(devices.modelId, deviceModels.id))
      .where(and(eq(devices.id, id), isNull(devices.deletedAt)))
      .limit(1);
    return device;
  }

  async findByIdentifiers(ids: string[], tx: any = db) {
    if (ids.length === 0) return [];
    // Include soft-deleted rows intentionally: the `identifier` column has a DB-level
    // unique constraint on ALL rows. Allowing soft-deleted identifiers to bypass this
    // check would cause a unique constraint violation in createMany → 500.
    // Re-ingesting soft-deleted identifiers requires a revive or hard-delete first.
    return await tx.select({ identifier: devices.identifier }).from(devices).where(inArray(devices.identifier, ids));
  }

  async findManyByIdentifiers(ids: string[], tx: any = db) {
    if (ids.length === 0) return [];
    return await tx.select({ id: devices.id, identifier: devices.identifier }).from(devices).where(inArray(devices.identifier, ids));
  }

  async findManyByIdentifiersWithModel(ids: string[], tx: any = db) {
    if (ids.length === 0) return [];
    return await tx
      .select({
        id: devices.id,
        identifier: devices.identifier,
        modelId: devices.modelId,
        assetType: deviceModels.assetType,
      })
      .from(devices)
      .leftJoin(deviceModels, eq(devices.modelId, deviceModels.id))
      .where(and(inArray(devices.identifier, ids), isNull(devices.deletedAt)));
  }

  async update(id: string, data: UpdateDeviceDto, tx: any = db) {
    const { activationDate, planExpiryDate, ...rest } = data;
    const [updated] = await tx
        .update(devices)
        .set({
            ...rest,
            ...(activationDate !== undefined && { activationDate: activationDate ? sql`${activationDate}::timestamp` : null }),
            ...(planExpiryDate !== undefined && { planExpiryDate: planExpiryDate ? sql`${planExpiryDate}::timestamp` : null }),
            updatedAt: new Date(),
        })
        .where(eq(devices.id, id))
        .returning();

    if (!updated) return null;

    // Fetch with join to get modelName and brand
    const [updatedWithModel] = await tx
      .select({
        id: devices.id,
        identifier: devices.identifier,
        status: devices.status,
        modelId: devices.modelId,
        modelName: deviceModels.name,
        brand: deviceModels.brand,
        assetType: deviceModels.assetType,
        carrier: devices.carrier,
        activationDate: sql<string>`${devices.activationDate}::text`,
        planExpiryDate: sql<string>`${devices.planExpiryDate}::text`,
        firmwareVersion: devices.firmwareVersion,
        hardwareRevision: devices.hardwareRevision,
        pairedDeviceId: devices.pairedDeviceId,
        createdAt: devices.createdAt,
        updatedAt: devices.updatedAt,
      })
      .from(devices)
      .leftJoin(deviceModels, eq(devices.modelId, deviceModels.id))
      .where(eq(devices.id, updated.id))
      .limit(1);
      
    return updatedWithModel;
  }

  async remove(id: string, tx: any = db) {
    // Soft delete
    const [deletedDevice] = await tx.update(devices).set({ deletedAt: new Date() }).where(eq(devices.id, id)).returning();
    return deletedDevice;
  }
}
