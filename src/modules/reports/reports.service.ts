import { db } from '../../db';
import { devices, deviceModels, dispatches, deviceDamage } from '../../db/schema';
import { eq, sql, and, gte, lte, count, isNull } from 'drizzle-orm';

// For item aggregation
import { dispatchItems } from '../../db/schema';

export class ReportsService {
  async getInventoryByModel() {
    return await db
      .select({
        modelId: deviceModels.id,
        modelName: deviceModels.name,
        brand: deviceModels.brand,
        minStock: deviceModels.minStock,
        totalStock: count(devices.id),
      })
      .from(deviceModels)
      .leftJoin(devices, eq(deviceModels.id, devices.modelId))
      .where(and(
        isNull(deviceModels.deletedAt),
        sql`(${devices.id} IS NULL OR ${devices.deletedAt} IS NULL)`
      ))
      .groupBy(deviceModels.id, deviceModels.name, deviceModels.brand, deviceModels.minStock);
  }

  async getStatusDistribution() {
    return await db
      .select({
        status: devices.status,
        count: count(devices.id),
      })
      .from(devices)
      .where(isNull(devices.deletedAt))
      .groupBy(devices.status);
  }

  async getDispatchSummary(startDate?: string, endDate?: string) {
    let whereClause = undefined;
    if (startDate && endDate) {
        whereClause = and(
            gte(dispatches.dispatchDate, new Date(startDate)),
            lte(dispatches.dispatchDate, new Date(endDate))
        );
    } else if (startDate) {
        whereClause = gte(dispatches.dispatchDate, new Date(startDate));
    } else if (endDate) {
        whereClause = lte(dispatches.dispatchDate, new Date(endDate));
    }

    // Subquery to get item list per dispatch
    const itemAggregation = db
        .select({
            dispatchId: dispatchItems.dispatchId,
            items: sql<string>`string_agg(${devices.identifier}, ', ')`.as('items')
        })
        .from(dispatchItems)
        .leftJoin(devices, eq(dispatchItems.deviceId, devices.id))
        .groupBy(dispatchItems.dispatchId)
        .as('item_aggregation');

    const query = db
      .select({
        id: dispatches.id,
        dispatchDate: dispatches.dispatchDate,
        dispatchedBy: dispatches.dispatchedBy,
        location: dispatches.location,
        deviceId: dispatches.deviceId,
        customerId: dispatches.customerId,
        signOffPath: dispatches.signOffPath,
        items: itemAggregation.items
      })
      .from(dispatches)
      .leftJoin(itemAggregation, eq(dispatches.id, itemAggregation.dispatchId));

    if (whereClause) {
        return await query.where(whereClause);
    }
    return await query;
  }

  async getDamagedSummary() {
    return await db
      .select({
        id: deviceDamage.id,
        deviceId: deviceDamage.deviceId,
        issueDescription: deviceDamage.issueDescription,
        reportedBy: deviceDamage.reportedBy,
        reportedDate: deviceDamage.reportedDate,
      })
      .from(deviceDamage)
      .orderBy(sql`${deviceDamage.reportedDate} DESC`);
  }
}
