import { describe, it, expect, beforeEach } from "bun:test";
import { Elysia } from "elysia";
import { createDeviceDamageRoutes } from "../src/modules/deviceDamage/deviceDamage.route";
import { DeviceDamageService } from "../src/modules/deviceDamage/deviceDamage.service";
import { CreateDeviceDamageDto } from "../src/modules/deviceDamage/deviceDamage.validator";

// Mock Repositories
class MockDeviceDamageRepository {
  private store: any[] = [];
  async create(data: any) {
    const newRecord = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...data };
    this.store.push(newRecord);
    return newRecord;
  }
  async findById(id: string) { return this.store.find(r => r.id === id); }
  async findAll() { return this.store; }
  reset() { this.store = []; }
}

class MockDevicesRepository {
  private store: any[] = [];
  async create(data: any) {
    const newDevice = { id: crypto.randomUUID(), status: 'IN_STOCK', ...data };
    this.store.push(newDevice);
    return newDevice;
  }
  async findById(id: string) { return this.store.find(d => d.id === id && !d.deletedAt); }
  async update(id: string, data: any) {
    const index = this.store.findIndex(d => d.id === id);
    if (index !== -1) {
      this.store[index] = { ...this.store[index], ...data };
      return this.store[index];
    }
    return null;
  }
  reset() { this.store = []; }
}

// Mock the 'db' transaction utility
import * as dbModule from '../src/db';

describe("Device Damage API", () => {
  let app: Elysia;
  let mockDeviceDamageRepository: MockDeviceDamageRepository;
  let mockDevicesRepository: MockDevicesRepository;
  let createdDeviceId: string;

  beforeEach(async () => {
    mockDeviceDamageRepository = new MockDeviceDamageRepository();
    mockDevicesRepository = new MockDevicesRepository();
    
    mockDeviceDamageRepository.reset();
    mockDevicesRepository.reset();

    // Mock db.transaction to simply execute the callback immediately for tests
    dbModule.db.transaction = async (cb: (tx: any) => Promise<any>) => {
      try {
        const result = await cb({});
        return result;
      } catch (e) {
        throw e;
      }
    };

    // Create a dummy device for testing
    const dummyDevice = await mockDevicesRepository.create({ imei: 'DMG-DEV-1', modelId: crypto.randomUUID(), status: 'IN_STOCK' });
    createdDeviceId = dummyDevice.id;

    const mockAuditService = { log: async () => ({}) } as any;
    const deviceDamageService = new DeviceDamageService(
      mockDeviceDamageRepository as any,
      mockDevicesRepository as any,
      mockAuditService
    );
    app = new Elysia().use(createDeviceDamageRoutes(deviceDamageService));
  });

  it("should log new device damage and update device status to DAMAGED (POST /damage)", async () => {
    const damageData: CreateDeviceDamageDto = {
      deviceId: createdDeviceId,
      issueDescription: "Screen broken, unable to power on.",
      reportedBy: "Technician X",
    };

    const response = await app.handle(
      new Request("http://localhost/damage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(damageData),
      })
    );

    expect(response.status).toBe(201);
    const damageRecord = await response.json();
    expect(damageRecord).toHaveProperty("id");
    expect(damageRecord.deviceId).toBe(createdDeviceId);
    expect(damageRecord.issueDescription).toBe("Screen broken, unable to power on.");

    // Verify device status was updated to DAMAGED
    const updatedDevice = await mockDevicesRepository.findById(createdDeviceId);
    expect(updatedDevice?.status).toBe("DAMAGED");
  });

  it("should return 500 if device not found (POST /damage)", async () => {
    const damageData: CreateDeviceDamageDto = {
      deviceId: crypto.randomUUID(), // Non-existent device
      issueDescription: "Device lost.",
      reportedBy: "Admin",
    };

    const response = await app.handle(
      new Request("http://localhost/damage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(damageData),
      })
    );
    expect(response.status).toBe(500);
    const errorBody = await response.json();
    expect(errorBody.message).toContain("Failed to log device damage");
    expect(errorBody.error).toContain("Device with ID");
    expect(errorBody.error).toContain("not found.");
  });

  it("should get all device damage records (GET /damage)", async () => {
    await mockDeviceDamageRepository.create({ deviceId: createdDeviceId, issueDescription: "Minor scratch." });

    const response = await app.handle(
      new Request("http://localhost/damage", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const records = await response.json();
    expect(Array.isArray(records)).toBeTrue();
    expect(records.length).toBe(1);
    expect(records[0]).toHaveProperty("deviceId", createdDeviceId);
  });

  it("should get a device damage record by ID (GET /damage/:id)", async () => {
    const newDamageRecord = await mockDeviceDamageRepository.create({ deviceId: createdDeviceId, issueDescription: "Battery swelling." });

    const response = await app.handle(
      new Request(`http://localhost/damage/${newDamageRecord.id}`, { method: "GET" })
    );

    expect(response.status).toBe(200);
    const record = await response.json();
    expect(record).toHaveProperty("id", newDamageRecord.id);
    expect(record.issueDescription).toBe("Battery swelling.");
  });

  it("should return 404 for non-existent damage record (GET /damage/:id)", async () => {
    const response = await app.handle(
      new Request("http://localhost/damage/00000000-0000-0000-0000-000000000000", { method: "GET" })
    );
    expect(response.status).toBe(404);
  });
});
