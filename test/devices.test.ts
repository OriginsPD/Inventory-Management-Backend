import { describe, it, expect, beforeEach } from "bun:test";
import { Elysia } from "elysia";
import { createDevicesRoutes } from "../src/modules/devices/devices.route";
import { DevicesService } from "../src/modules/devices/devices.service";
import { DeviceModelsService } from "../src/modules/deviceModels/deviceModels.service";
import { CreateDeviceDto, UpdateDeviceDto, StockRefillDto, BulkUploadRelationshipDto } from "../src/modules/devices/devices.validator";
import { CreateDeviceModelDto, UpdateDeviceModelDto } from "../src/modules/deviceModels/deviceModels.validator";
import * as dbModule from '../src/db';

// --- Mock DeviceModelsRepository ---
class MockDeviceModelsRepository {
// ... existing
  private store: any[] = [];

  async create(data: CreateDeviceModelDto) {
    const newModel = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
      ...data,
    };
    this.store.push(newModel);
    return newModel;
  }

  async findById(id: string) {
    return this.store.find(item => item.id === id && !item.deletedAt);
  }

  reset() {
    this.store = [];
  }
}

// --- Mock DevicesRepository ---
class MockDevicesRepository {
// ... existing
  private store: any[] = [];

  async create(data: CreateDeviceDto) {
    const newDevice = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
      ...data,
      status: data.status || 'IN_STOCK' // Default status if not provided
    };
    this.store.push(newDevice);
    return newDevice;
  }

  async createMany(data: CreateDeviceDto[]) {
    const newDevices = data.map(deviceData => ({
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
      ...deviceData,
      status: deviceData.status || 'IN_STOCK' // Default status if not provided
    }));
    this.store.push(...newDevices);
    return newDevices;
  }

  async findAll() {
    return this.store.filter(item => !item.deletedAt);
  }

  async findById(id: string) {
    return this.store.find(item => item.id === id && !item.deletedAt);
  }

  async findByIdentifiers(ids: string[]) {
    return this.store.filter(item => ids.includes(item.identifier));
  }

  async findManyByIdentifiers(ids: string[]) {
    return this.store.filter(item => ids.includes(item.identifier));
  }

  async findManyByIdentifiersWithModel(ids: string[], _tx?: any) {
    return this.store
      .filter(item => ids.includes(item.identifier) && !item.deletedAt)
      .map(item => ({
        id: item.id,
        identifier: item.identifier,
        modelId: item.modelId,
        assetType: item.assetType || null,
      }));
  }

  async update(id: string, data: UpdateDeviceDto) {
    const index = this.store.findIndex(item => item.id === id && !item.deletedAt);
    if (index !== -1) {
      this.store[index] = { ...this.store[index], ...data, updatedAt: new Date().toISOString() };
      return this.store[index];
    }
    return null;
  }

  async remove(id: string) {
    const index = this.store.findIndex(item => item.id === id && !item.deletedAt);
    if (index !== -1) {
      this.store[index] = { ...this.store[index], deletedAt: new Date().toISOString() };
      return this.store[index];
    }
    return null;
  }

  reset() {
    this.store = [];
  }
}

class MockDeviceRelationshipsRepository {
    private store: any[] = [];

    async create(primaryDeviceId: string, linkedDeviceId: string) {
      // Simulate onConflictDoNothing
      const existing = this.store.find(
        r => r.primaryDeviceId === primaryDeviceId && r.linkedDeviceId === linkedDeviceId
      );
      if (existing) return null;
      const newRel = { id: crypto.randomUUID(), primaryDeviceId, linkedDeviceId, createdAt: new Date().toISOString() };
      this.store.push(newRel);
      return newRel;
    }
    async findByPrimaryId() { return []; }
    async delete() { return []; }
    async deleteAllForPrimary() { return []; }
    reset() { this.store = []; }
}


describe("Devices API", () => {
  let app: Elysia;
  let mockDevicesRepository: MockDevicesRepository;
  let mockDeviceModelsRepository: MockDeviceModelsRepository;
  let mockDeviceRelationshipsRepository: MockDeviceRelationshipsRepository;
  let createdDeviceId: string;
  let createdModelId: string; // To use for device creation/refill

  beforeEach(async () => {
    // Mock transaction
    dbModule.db.transaction = (cb: any) => cb(dbModule.db);

    mockDevicesRepository = new MockDevicesRepository();
    mockDeviceModelsRepository = new MockDeviceModelsRepository();
    mockDeviceRelationshipsRepository = new MockDeviceRelationshipsRepository();
    mockDevicesRepository.reset();
    mockDeviceModelsRepository.reset();
    mockDeviceRelationshipsRepository.reset();

    // Create a dummy device model for foreign key reference
    const dummyModel = await mockDeviceModelsRepository.create({
      name: "Dummy Model",
      brand: "Dummy Brand",
    });
    createdModelId = dummyModel.id;

    const mockAuditService = { log: async () => ({}) } as any;
    const devicesService = new DevicesService(
        mockDevicesRepository as any, 
        mockDeviceModelsRepository as any, 
        mockDeviceRelationshipsRepository as any,
        mockAuditService
    );
    app = new Elysia().use(createDevicesRoutes(devicesService));
    createdDeviceId = '';
  });

  it("should create a new device (POST /devices)", async () => {
    const response = await app.handle(
      new Request("http://localhost/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: "123456789012345",
          modelId: createdModelId,
        }),
      })
    );

    expect(response.status).toBe(201);
    const device = await response.json();
    expect(device).toHaveProperty("id");
    expect(device.identifier).toBe("123456789012345");
    expect(device.modelId).toBe(createdModelId);
    expect(device.status).toBe("IN_STOCK");
    createdDeviceId = device.id;
  });

  it("should get all devices (GET /devices)", async () => {
    // Create one device first
    await mockDevicesRepository.create({ identifier: "IMEI1", modelId: createdModelId });
    await mockDevicesRepository.create({ identifier: "IMEI2", modelId: createdModelId });

    const response = await app.handle(
      new Request("http://localhost/devices", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const devices = await response.json();
    expect(Array.isArray(devices)).toBeTrue();
    expect(devices.length).toBe(2);
    expect(devices[0]).toHaveProperty("identifier");
  });

  it("should get a device by ID (GET /devices/:id)", async () => {
    const newDevice = await mockDevicesRepository.create({ identifier: "IMEI-SINGLE", modelId: createdModelId });
    createdDeviceId = newDevice.id;

    const response = await app.handle(
      new Request(`http://localhost/devices/${createdDeviceId}`, { method: "GET" })
    );

    expect(response.status).toBe(200);
    const device = await response.json();
    expect(device).toHaveProperty("id", createdDeviceId);
    expect(device.identifier).toBe("IMEI-SINGLE");
  });

  it("should return 404 for non-existent device (GET /devices/:id)", async () => {
    const response = await app.handle(
      new Request("http://localhost/devices/00000000-0000-0000-0000-000000000000", { method: "GET" })
    );
    expect(response.status).toBe(404);
  });

  it("should update a device (PATCH /devices/:id)", async () => {
    const newDevice = await mockDevicesRepository.create({ identifier: "IMEI-UPDATE", modelId: createdModelId });
    createdDeviceId = newDevice.id;

    const response = await app.handle(
      new Request(`http://localhost/devices/${createdDeviceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "DISPATCHED" }),
      })
    );

    expect(response.status).toBe(200);
    const updatedDevice = await response.json();
    expect(updatedDevice).toHaveProperty("id", createdDeviceId);
    expect(updatedDevice.status).toBe("DISPATCHED");
  });

  it("should soft delete a device (DELETE /devices/:id)", async () => {
    const newDevice = await mockDevicesRepository.create({ identifier: "IMEI-DELETE", modelId: createdModelId });
    createdDeviceId = newDevice.id;

    const response = await app.handle(
      new Request(`http://localhost/devices/${createdDeviceId}`, { method: "DELETE" })
    );
    expect(response.status).toBe(200);
    const message = await response.json();
    expect(message.message).toBe("Device soft deleted successfully");

    // Verify it's soft deleted (should not appear in findAll)
    const allDevicesResponse = await app.handle(
      new Request("http://localhost/devices", { method: "GET" })
    );
    const allDevices = await allDevicesResponse.json();
    expect(allDevices.some((device: any) => device.id === createdDeviceId)).toBeFalse();

    // Verify it's not found by findById
    const findByIdResponse = await app.handle(
        new Request(`http://localhost/devices/${createdDeviceId}`, { method: "GET" })
    );
    expect(findByIdResponse.status).toBe(404);
  });

  it("should refill stock (POST /devices/refill)", async () => {
    const refillData: StockRefillDto = {
      modelId: createdModelId,
      quantity: 5,
    };

    const response = await app.handle(
      new Request("http://localhost/devices/refill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(refillData),
      })
    );

    expect(response.status).toBe(201);
    const report = await response.json();
    expect(report.totalRows).toBe(5);
    expect(report.devicesCreated).toBe(5);
    expect(report.rowsSkipped).toBe(0);
    expect(Array.isArray(report.errors)).toBeTrue();

    // Verify they are in the store
    const allDevices = await mockDevicesRepository.findAll();
    expect(allDevices.length).toBe(5); // 5 created, 0 before
  });

  it("should return 500 if modelId for refill does not exist", async () => {
    const refillData: StockRefillDto = {
      modelId: "00000000-0000-0000-0000-000000000000", // Non-existent model ID
      quantity: 1,
    };

    const response = await app.handle(
      new Request("http://localhost/devices/refill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(refillData),
      })
    );

    expect(response.status).toBe(404);
    const errorResponse = await response.json();
    expect(errorResponse.message).toContain("not found");
  });

  // --- Bulk Upload with Relationship Linking Tests ---

  it("should link two existing devices via bulk-upload (POST /devices/relationships/bulk-upload)", async () => {
    // Create tracker and SIM models with asset types
    const trackerModel = await mockDeviceModelsRepository.create({
      name: "GPS Tracker", brand: "TestBrand", assetType: "TRACKER",
    } as any);
    const simModel = await mockDeviceModelsRepository.create({
      name: "SIM Card", brand: "TestBrand", assetType: "SIM",
    } as any);

    // Create existing devices with asset type info for the mock
    await mockDevicesRepository.create({ identifier: "TRACKER-001", modelId: trackerModel.id, assetType: "TRACKER" } as any);
    await mockDevicesRepository.create({ identifier: "SIM-001", modelId: simModel.id, assetType: "SIM" } as any);

    const response = await app.handle(
      new Request("http://localhost/devices/relationships/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationships: [
            { primaryIdentifier: "TRACKER-001", linkedIdentifier: "SIM-001" },
          ],
          createMissing: false,
        }),
      })
    );

    expect(response.status).toBe(200);
    const report = await response.json();
    expect(report.totalRows).toBe(1);
    expect(report.relationshipsCreated).toBe(1);
    expect(report.rowsSkipped).toBe(0);
    expect(report.devicesCreated).toBe(0);
    expect(report.errors).toHaveLength(0);
  });

  it("should skip rows when devices not found and createMissing is false", async () => {
    const response = await app.handle(
      new Request("http://localhost/devices/relationships/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationships: [
            { primaryIdentifier: "NONEXISTENT-001", linkedIdentifier: "NONEXISTENT-002" },
          ],
          createMissing: false,
        }),
      })
    );

    expect(response.status).toBe(200);
    const report = await response.json();
    expect(report.totalRows).toBe(1);
    expect(report.relationshipsCreated).toBe(0);
    expect(report.rowsSkipped).toBe(1);
    expect(report.errors.length).toBeGreaterThan(0);
  });

  it("should create missing devices and link them when createMissing is true", async () => {
    const trackerModel = await mockDeviceModelsRepository.create({
      name: "GPS Tracker V2", brand: "TestBrand", assetType: "TRACKER",
    } as any);
    const simModel = await mockDeviceModelsRepository.create({
      name: "SIM V2", brand: "TestBrand", assetType: "SIM",
    } as any);

    const response = await app.handle(
      new Request("http://localhost/devices/relationships/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationships: [
            { primaryIdentifier: "NEW-TRACKER-001", linkedIdentifier: "NEW-SIM-001" },
          ],
          createMissing: true,
          defaultPrimaryModelId: trackerModel.id,
          defaultLinkedModelId: simModel.id,
        }),
      })
    );

    expect(response.status).toBe(200);
    const report = await response.json();
    expect(report.totalRows).toBe(1);
    expect(report.devicesCreated).toBe(2);
    expect(report.relationshipsCreated).toBe(1);
    expect(report.rowsSkipped).toBe(0);
  });

  it("should reject incompatible asset type relationships in bulk-upload", async () => {
    const simModel1 = await mockDeviceModelsRepository.create({
      name: "SIM A", brand: "TestBrand", assetType: "SIM",
    } as any);
    const simModel2 = await mockDeviceModelsRepository.create({
      name: "SIM B", brand: "TestBrand", assetType: "SIM",
    } as any);

    // Two SIMs cannot be linked to each other
    await mockDevicesRepository.create({ identifier: "SIM-A", modelId: simModel1.id, assetType: "SIM" } as any);
    await mockDevicesRepository.create({ identifier: "SIM-B", modelId: simModel2.id, assetType: "SIM" } as any);

    const response = await app.handle(
      new Request("http://localhost/devices/relationships/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationships: [
            { primaryIdentifier: "SIM-A", linkedIdentifier: "SIM-B" },
          ],
          createMissing: false,
        }),
      })
    );

    expect(response.status).toBe(200);
    const report = await response.json();
    expect(report.totalRows).toBe(1);
    expect(report.relationshipsCreated).toBe(0);
    expect(report.rowsSkipped).toBe(1);
    expect(report.errors[0]).toContain("Invalid relationship");
  });

  it("should handle duplicate relationships gracefully in bulk-upload", async () => {
    const trackerModel = await mockDeviceModelsRepository.create({
      name: "Tracker Dup", brand: "TestBrand", assetType: "TRACKER",
    } as any);
    const simModel = await mockDeviceModelsRepository.create({
      name: "SIM Dup", brand: "TestBrand", assetType: "SIM",
    } as any);

    await mockDevicesRepository.create({ identifier: "DUP-TRACKER", modelId: trackerModel.id, assetType: "TRACKER" } as any);
    await mockDevicesRepository.create({ identifier: "DUP-SIM", modelId: simModel.id, assetType: "SIM" } as any);

    // First upload — should create relationship
    await app.handle(
      new Request("http://localhost/devices/relationships/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationships: [{ primaryIdentifier: "DUP-TRACKER", linkedIdentifier: "DUP-SIM" }],
          createMissing: false,
        }),
      })
    );

    // Second upload — same pair, should skip as duplicate
    const response = await app.handle(
      new Request("http://localhost/devices/relationships/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationships: [{ primaryIdentifier: "DUP-TRACKER", linkedIdentifier: "DUP-SIM" }],
          createMissing: false,
        }),
      })
    );

    expect(response.status).toBe(200);
    const report = await response.json();
    expect(report.relationshipsCreated).toBe(0);
    expect(report.rowsSkipped).toBe(1);
    expect(report.errors[0]).toContain("already exists");
  });

  it("should return correct report structure with mixed results in bulk-upload", async () => {
    const trackerModel = await mockDeviceModelsRepository.create({
      name: "Tracker Mix", brand: "TestBrand", assetType: "TRACKER",
    } as any);
    const simModel = await mockDeviceModelsRepository.create({
      name: "SIM Mix", brand: "TestBrand", assetType: "SIM",
    } as any);

    await mockDevicesRepository.create({ identifier: "MIX-TRACKER", modelId: trackerModel.id, assetType: "TRACKER" } as any);
    await mockDevicesRepository.create({ identifier: "MIX-SIM", modelId: simModel.id, assetType: "SIM" } as any);

    const response = await app.handle(
      new Request("http://localhost/devices/relationships/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationships: [
            { primaryIdentifier: "MIX-TRACKER", linkedIdentifier: "MIX-SIM" },      // Should succeed
            { primaryIdentifier: "MISSING-1", linkedIdentifier: "MIX-SIM" },         // Should skip (missing primary)
            { primaryIdentifier: "MIX-SIM", linkedIdentifier: "MIX-TRACKER" },       // Should skip (SIM->TRACKER invalid)
          ],
          createMissing: false,
        }),
      })
    );

    expect(response.status).toBe(200);
    const report = await response.json();
    expect(report.totalRows).toBe(3);
    expect(report.relationshipsCreated).toBe(1);
    expect(report.rowsSkipped).toBe(2);
    expect(report.devicesCreated).toBe(0);
    expect(report.errors).toHaveLength(2);
  });

  it("should skip rows with self-referencing identifiers in bulk-upload", async () => {
    const trackerModel = await mockDeviceModelsRepository.create({
      name: "Tracker Self", brand: "TestBrand", assetType: "TRACKER",
    } as any);
    await mockDevicesRepository.create({ identifier: "SELF-REF", modelId: trackerModel.id, assetType: "TRACKER" } as any);

    const response = await app.handle(
      new Request("http://localhost/devices/relationships/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationships: [
            { primaryIdentifier: "SELF-REF", linkedIdentifier: "SELF-REF" },
          ],
          createMissing: false,
        }),
      })
    );

    expect(response.status).toBe(200);
    const report = await response.json();
    expect(report.rowsSkipped).toBe(1);
    expect(report.errors[0]).toContain("same");
  });

  it("should require model IDs when createMissing is true", async () => {
    const response = await app.handle(
      new Request("http://localhost/devices/relationships/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationships: [
            { primaryIdentifier: "ANY-1", linkedIdentifier: "ANY-2" },
          ],
          createMissing: true,
          // Missing defaultPrimaryModelId and defaultLinkedModelId
        }),
      })
    );

    // Should fail validation (Zod refine)
    expect(response.status).toBe(422);
  });
});
