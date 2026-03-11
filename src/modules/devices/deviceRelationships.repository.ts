import { db } from '../../db';
import { deviceRelationships, devices, deviceModels } from '../../db/schema';
import { eq, and, sql, inArray } from 'drizzle-orm';

export class DeviceRelationshipsRepository {
  async create(primaryDeviceId: string, linkedDeviceId: string, tx: any = db) {
    const [newRel] = await tx
      .insert(deviceRelationships)
      .values({ primaryDeviceId, linkedDeviceId })
      .onConflictDoNothing()
      .returning();
    return newRel;
  }

  async findByPrimaryId(primaryDeviceId: string, tx: any = db) {
    return await tx
      .select({
        id: deviceRelationships.id,
        linkedDeviceId: deviceRelationships.linkedDeviceId,
        identifier: devices.identifier,
        modelName: deviceModels.name,
        assetType: deviceModels.assetType,
      })
      .from(deviceRelationships)
      .leftJoin(devices, eq(deviceRelationships.linkedDeviceId, devices.id))
      .leftJoin(deviceModels, eq(devices.modelId, deviceModels.id))
      .where(eq(deviceRelationships.primaryDeviceId, primaryDeviceId));
  }

  async delete(primaryDeviceId: string, linkedDeviceId: string, tx: any = db) {
    return await tx
      .delete(deviceRelationships)
      .where(
        and(
          eq(deviceRelationships.primaryDeviceId, primaryDeviceId),
          eq(deviceRelationships.linkedDeviceId, linkedDeviceId)
        )
      );
  }

  async deleteAllForPrimary(primaryDeviceId: string, tx: any = db) {
    return await tx
      .delete(deviceRelationships)
      .where(eq(deviceRelationships.primaryDeviceId, primaryDeviceId));
  }
}
