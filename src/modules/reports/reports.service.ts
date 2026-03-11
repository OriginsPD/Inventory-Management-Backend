import { db } from '../../db';
import { devices, deviceModels, dispatches, deviceDamage, deviceTesting, deviceReplacements, stockRefills } from '../../db/schema';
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

  async getTestingSummary() {
    const results = await db
      .select({
        result: deviceTesting.result,
        count: count(deviceTesting.id),
      })
      .from(deviceTesting)
      .groupBy(deviceTesting.result);

    const passCount = Number(results.find(r => r.result === 'PASS')?.count ?? 0);
    const failCount = Number(results.find(r => r.result === 'FAIL')?.count ?? 0);
    const total = passCount + failCount;
    const passRate = total > 0 ? Math.round((passCount / total) * 100) : 0;

    return { passCount, failCount, total, passRate };
  }

  async getReplacementsSummary() {
    const oldDevice = { ...devices, identifier: devices.identifier };

    return await db
      .select({
        id: deviceReplacements.id,
        oldDeviceId: deviceReplacements.oldDeviceId,
        newDeviceId: deviceReplacements.newDeviceId,
        reason: deviceReplacements.reason,
        replacementDate: deviceReplacements.replacementDate,
        createdAt: deviceReplacements.createdAt,
      })
      .from(deviceReplacements)
      .orderBy(sql`${deviceReplacements.createdAt} DESC`);
  }

  async getStockTrend() {
    return await db.execute(sql`
      SELECT
        TO_CHAR(DATE_TRUNC('month', received_date), 'YYYY-MM') AS month,
        SUM(quantity) AS total_received
      FROM stock_refills
      WHERE received_date >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', received_date)
      ORDER BY DATE_TRUNC('month', received_date) ASC
    `);
  }

  async getDispatchTrend() {
    return await db.execute(sql`
      SELECT
        TO_CHAR(DATE_TRUNC('month', dispatch_date), 'YYYY-MM') AS month,
        COUNT(*) AS total_dispatched
      FROM dispatches
      WHERE dispatch_date >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', dispatch_date)
      ORDER BY DATE_TRUNC('month', dispatch_date) ASC
    `);
  }
}
