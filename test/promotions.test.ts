import { describe, it, expect, beforeEach } from "bun:test";
import { Elysia } from "elysia";
import { createPromotionsRoutes } from "../src/modules/promotions/promotions.route";
import { PromotionsService } from "../src/modules/promotions/promotions.service";

// Mock Repositories
class MockPromotionsRepository {
  private store: any[] = [];
  async create(data: any) {
    const newRecord = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...data };
    this.store.push(newRecord);
    return newRecord;
  }
  async findAll() { return this.store; }
}

class MockDevicesRepository {
  private store: any[] = [];
  async create(data: any) {
    const newDevice = { id: crypto.randomUUID(), status: 'IN_STOCK', ...data };
    this.store.push(newDevice);
    return newDevice;
  }
  async findById(id: string) { return this.store.find(d => d.id === id); }
  async update(id: string, data: any) {
    const index = this.store.findIndex(d => d.id === id);
    if (index !== -1) {
      this.store[index] = { ...this.store[index], ...data };
      return this.store[index];
    }
    return null;
  }
}

import * as dbModule from '../src/db';

describe("Promotions API", () => {
  let app: Elysia;
  let mockPromosRepo: MockPromotionsRepository;
  let mockDevicesRepo: MockDevicesRepository;
  let deviceId: string;

  beforeEach(async () => {
    mockPromosRepo = new MockPromotionsRepository();
    mockDevicesRepo = new MockDevicesRepository();
    
    dbModule.db.transaction = async (cb: any) => await cb({});

    const dummyDevice = await mockDevicesRepo.create({ imei: 'PROMO-1', modelId: 'm1' });
    deviceId = dummyDevice.id;

    const mockAudit = { log: async () => ({}) } as any;
    const service = new PromotionsService(mockPromosRepo as any, mockDevicesRepo as any, mockAudit);
    app = new Elysia().use(createPromotionsRoutes(service));
  });

  it("should create a promotion and update device status (POST /promotions)", async () => {
    const response = await app.handle(
      new Request("http://localhost/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: deviceId,
          promotionType: "Marketing Gift",
          approvedBy: "Manager A",
        }),
      })
    );

    expect(response.status).toBe(200);
    const promo = await response.json();
    expect(promo).toHaveProperty("id");

    const device = await mockDevicesRepo.findById(deviceId);
    expect(device?.status).toBe("PROMOTIONAL");
  });
});
