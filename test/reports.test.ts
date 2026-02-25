import { describe, it, expect, beforeEach } from "bun:test";
import { Elysia } from "elysia";
import { createReportsRoutes } from "../src/modules/reports/reports.route";
import { ReportsService } from "../src/modules/reports/reports.service";

// Mocking the database calls within ReportsService
// For reports, we test the route and service integration, but mock the DB responses.
class MockReportsService extends ReportsService {
  async getInventoryByModel() {
    return [
      { modelId: 'm1', modelName: 'Model X', brand: 'Brand A', totalStock: 10 },
      { modelId: 'm2', modelName: 'Model Y', brand: 'Brand B', totalStock: 5 },
    ] as any;
  }

  async getStatusDistribution() {
    return [
      { status: 'IN_STOCK', count: 15 },
      { status: 'DISPATCHED', count: 5 },
    ] as any;
  }

  async getDispatchSummary(startDate?: string, endDate?: string) {
    return [
      { id: 'd1', dispatchDate: new Date().toISOString(), dispatchedBy: 'User A', location: 'Loc 1', deviceId: 'dev1', customerId: 'c1' },
    ] as any;
  }

  async getDamagedSummary() {
    return [
      { id: 'dmg1', deviceId: 'dev1', issueDescription: 'Broken', reportedBy: 'Tech A', reportedDate: new Date().toISOString() },
    ] as any;
  }
}

describe("Reports API", () => {
  let app: Elysia;

  beforeEach(() => {
    const mockReportsService = new MockReportsService();
    app = new Elysia().use(createReportsRoutes(mockReportsService));
  });

  it("should get inventory by model report (GET /reports/inventory-by-model)", async () => {
    const response = await app.handle(
      new Request("http://localhost/reports/inventory-by-model", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data)).toBeTrue();
    expect(data.length).toBe(2);
    expect(data[0]).toHaveProperty("modelName", "Model X");
  });

  it("should get status distribution report (GET /reports/status-distribution)", async () => {
    const response = await app.handle(
      new Request("http://localhost/reports/status-distribution", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data)).toBeTrue();
    expect(data[0]).toHaveProperty("status", "IN_STOCK");
  });

  it("should get dispatch summary (GET /reports/dispatches)", async () => {
    const response = await app.handle(
      new Request("http://localhost/reports/dispatches", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data)).toBeTrue();
    expect(data[0]).toHaveProperty("dispatchedBy", "User A");
  });

  it("should get damage summary (GET /reports/damage-summary)", async () => {
    const response = await app.handle(
      new Request("http://localhost/reports/damage-summary", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data)).toBeTrue();
    expect(data[0]).toHaveProperty("issueDescription", "Broken");
  });
});
