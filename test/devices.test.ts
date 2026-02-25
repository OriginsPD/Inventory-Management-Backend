import { describe, it, expect, beforeEach } from "bun:test";
import { Elysia } from "elysia";
import { createDevicesRoutes } from "../src/modules/devices/devices.route";
import { DevicesService } from "../src/modules/devices/devices.service";
import { DeviceModelsService } from "../src/modules/deviceModels/deviceModels.service";
import { CreateDeviceDto, UpdateDeviceDto, StockRefillDto } from "../src/modules/devices/devices.validator";
import { CreateDeviceModelDto, UpdateDeviceModelDto } from "../src/modules/deviceModels/deviceModels.validator";

// --- Mock DeviceModelsRepository ---
class MockDeviceModelsRepository {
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


describe("Devices API", () => {
  let app: Elysia;
  let mockDevicesRepository: MockDevicesRepository;
  let mockDeviceModelsRepository: MockDeviceModelsRepository;
  let createdDeviceId: string;
  let createdModelId: string; // To use for device creation/refill

  beforeEach(async () => {
    mockDevicesRepository = new MockDevicesRepository();
    mockDeviceModelsRepository = new MockDeviceModelsRepository();
    mockDevicesRepository.reset();
    mockDeviceModelsRepository.reset();

    // Create a dummy device model for foreign key reference
    const dummyModel = await mockDeviceModelsRepository.create({
      name: "Dummy Model",
      brand: "Dummy Brand",
    });
    createdModelId = dummyModel.id;

    const mockAuditService = { log: async () => ({}) } as any;
    const devicesService = new DevicesService(mockDevicesRepository as any, mockDeviceModelsRepository as any, mockAuditService);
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
    const createdDevices = await response.json();
    expect(Array.isArray(createdDevices)).toBeTrue();
    expect(createdDevices.length).toBe(5);
    expect(createdDevices[0]).toHaveProperty("identifier");
    expect(createdDevices[0].modelId).toBe(createdModelId);
    expect(createdDevices[0].status).toBe("IN_STOCK");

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

    expect(response.status).toBe(500);
    const errorResponse = await response.json();
    expect(errorResponse.message).toContain("Failed to refill stock");
  });
});
