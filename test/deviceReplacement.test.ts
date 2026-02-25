import { describe, it, expect, beforeEach } from "bun:test";
import { Elysia } from "elysia";
import { createDeviceReplacementRoutes } from "../src/modules/deviceReplacement/deviceReplacement.route";
import { DeviceReplacementService } from "../src/modules/deviceReplacement/deviceReplacement.service";
import { CreateDeviceReplacementDto } from "../src/modules/deviceReplacement/deviceReplacement.validator";

// Mock Repositories
class MockDeviceReplacementRepository {
  private store: any[] = [];
  async create(data: any) {
    const newRecord = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...data };
    this.store.push(newRecord);
    return newRecord;
  }
  async findAll() { return this.store; }
  async findById(id: string) { return this.store.find(r => r.id === id); }
  reset() { this.store = []; }
}

class MockDevicesRepository {
  private store: any[] = [];
  async create(data: any) {
    const newDevice = { id: crypto.randomUUID(), ...data };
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

describe("Device Replacement API", () => {
  let app: Elysia;
  let mockDeviceReplacementRepository: MockDeviceReplacementRepository;
  let mockDevicesRepository: MockDevicesRepository;
  let oldDeviceId: string;
  let newDeviceId: string;

  beforeEach(async () => {
    mockDeviceReplacementRepository = new MockDeviceReplacementRepository();
    mockDevicesRepository = new MockDevicesRepository();
    
    mockDeviceReplacementRepository.reset();
    mockDevicesRepository.reset();

    // Mock db.transaction
    dbModule.db.transaction = async (cb: (tx: any) => Promise<any>) => {
      try {
        return await cb({});
      } catch (e) {
        throw e;
      }
    };

    // Create dummy devices for replacement scenario
    // Old device must be DISPATCHED (or technically just not REPLACED)
    const oldDevice = await mockDevicesRepository.create({ imei: 'OLD-DEV', modelId: crypto.randomUUID(), status: 'DISPATCHED' });
    oldDeviceId = oldDevice.id;

    // New device must be IN_STOCK
    const newDevice = await mockDevicesRepository.create({ imei: 'NEW-DEV', modelId: crypto.randomUUID(), status: 'IN_STOCK' });
    newDeviceId = newDevice.id;

    const mockAuditService = { log: async () => ({}) } as any;
    const deviceReplacementService = new DeviceReplacementService(
      mockDeviceReplacementRepository as any,
      mockDevicesRepository as any,
      mockAuditService
    );
    app = new Elysia().use(createDeviceReplacementRoutes(deviceReplacementService));
  });

  it("should process a device replacement (POST /replacement)", async () => {
    const replacementData: CreateDeviceReplacementDto = {
      oldDeviceId: oldDeviceId,
      newDeviceId: newDeviceId,
      reason: "Old device malfunctioned.",
      replacementDate: new Date().toISOString(),
    };

    const response = await app.handle(
      new Request("http://localhost/replacement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(replacementData),
      })
    );

    expect(response.status).toBe(201);
    const replacementRecord = await response.json();
    expect(replacementRecord).toHaveProperty("id");
    expect(replacementRecord.oldDeviceId).toBe(oldDeviceId);
    expect(replacementRecord.newDeviceId).toBe(newDeviceId);

    // Verify status updates
    const updatedOldDevice = await mockDevicesRepository.findById(oldDeviceId);
    expect(updatedOldDevice?.status).toBe("REPLACED");

    const updatedNewDevice = await mockDevicesRepository.findById(newDeviceId);
    expect(updatedNewDevice?.status).toBe("DISPATCHED");
  });

  it("should return 500 if old device not found (POST /replacement)", async () => {
    const replacementData: CreateDeviceReplacementDto = {
      oldDeviceId: crypto.randomUUID(), // Non-existent
      newDeviceId: newDeviceId,
      reason: "Reason",
    };

    const response = await app.handle(
      new Request("http://localhost/replacement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(replacementData),
      })
    );
    expect(response.status).toBe(500);
    const errorBody = await response.json();
    expect(errorBody.message).toContain("Failed to create device replacement");
    expect(errorBody.error).toContain("Old device with ID");
    expect(errorBody.error).toContain("not found");
  });

  it("should return 500 if new device is not IN_STOCK (POST /replacement)", async () => {
    // Set new device to something else
    await mockDevicesRepository.update(newDeviceId, { status: 'DAMAGED' });

    const replacementData: CreateDeviceReplacementDto = {
      oldDeviceId: oldDeviceId,
      newDeviceId: newDeviceId,
      reason: "Reason",
    };

    const response = await app.handle(
      new Request("http://localhost/replacement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(replacementData),
      })
    );
    expect(response.status).toBe(500);
    const errorBody = await response.json();
    expect(errorBody.message).toContain("Failed to create device replacement");
    expect(errorBody.error).toContain("not IN_STOCK");
  });

  it("should return 500 if old device is already REPLACED (POST /replacement)", async () => {
    // Set old device to REPLACED
    await mockDevicesRepository.update(oldDeviceId, { status: 'REPLACED' });

    const replacementData: CreateDeviceReplacementDto = {
      oldDeviceId: oldDeviceId,
      newDeviceId: newDeviceId,
      reason: "Reason",
    };

    const response = await app.handle(
      new Request("http://localhost/replacement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(replacementData),
      })
    );
    expect(response.status).toBe(500);
    const errorBody = await response.json();
    expect(errorBody.message).toContain("Failed to create device replacement");
    expect(errorBody.error).toContain("already REPLACED");
  });

  it("should get all replacement records (GET /replacement)", async () => {
    await mockDeviceReplacementRepository.create({ oldDeviceId, newDeviceId, reason: "Test" });

    const response = await app.handle(
      new Request("http://localhost/replacement", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const records = await response.json();
    expect(Array.isArray(records)).toBeTrue();
    expect(records.length).toBe(1);
    expect(records[0]).toHaveProperty("reason", "Test");
  });

  it("should get a replacement record by ID (GET /replacement/:id)", async () => {
    const newRecord = await mockDeviceReplacementRepository.create({ oldDeviceId, newDeviceId, reason: "Single" });

    const response = await app.handle(
      new Request(`http://localhost/replacement/${newRecord.id}`, { method: "GET" })
    );

    expect(response.status).toBe(200);
    const record = await response.json();
    expect(record).toHaveProperty("id", newRecord.id);
    expect(record.reason).toBe("Single");
  });
});
