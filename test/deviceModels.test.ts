import { describe, it, expect, beforeEach } from "bun:test";
import { Elysia } from "elysia";
import { createDeviceModelsRoutes } from "../src/modules/deviceModels/deviceModels.route";
import { DeviceModelsService } from "../src/modules/deviceModels/deviceModels.service";
import { CreateDeviceModelDto, UpdateDeviceModelDto } from "../src/modules/deviceModels/deviceModels.validator";

// --- Mock DeviceModelsRepository ---
class MockDeviceModelsRepository {
  private store: any[] = [];

  async create(data: CreateDeviceModelDto) {
    const newModel = {
      id: crypto.randomUUID(), // Use real UUIDs
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
      ...data,
    };
    this.store.push(newModel);
    return newModel;
  }

  async findAll() {
    return this.store.filter(item => !item.deletedAt);
  }

  async findById(id: string) {
    return this.store.find(item => item.id === id && !item.deletedAt);
  }

  async update(id: string, data: UpdateDeviceModelDto) {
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

  // Helper for tests to reset the store
  reset() {
    this.store = [];
  }
}

describe("Device Models API", () => {
  let app: Elysia;
  let mockRepository: MockDeviceModelsRepository;
  let createdModelId: string;

  beforeEach(() => {
    mockRepository = new MockDeviceModelsRepository();
    mockRepository.reset(); // Clear store before each test
    const mockAuditService = { log: async () => ({}) } as any;
    const deviceModelsService = new DeviceModelsService(mockRepository as any, mockAuditService); // Cast to any to bypass type check for mock
    app = new Elysia().use(createDeviceModelsRoutes(deviceModelsService));
    createdModelId = ''; // Reset ID for each test
  });

  it("should create a new device model (POST /device-models)", async () => {
    const response = await app.handle(
      new Request("http://localhost/device-models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test Model X",
          brand: "Test Brand",
          category: "Smartphone",
        }),
      })
    );

    expect(response.status).toBe(201);
    const model = await response.json();
    expect(model).toHaveProperty("id");
    expect(model.name).toBe("Test Model X");
    createdModelId = model.id;
  });

  it("should get all device models (GET /device-models)", async () => {
    // Create one model first
    await mockRepository.create({ name: "Model A", brand: "Brand A", category: "Cat1" });
    await mockRepository.create({ name: "Model B", brand: "Brand B" });

    const response = await app.handle(
      new Request("http://localhost/device-models", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const models = await response.json();
    expect(Array.isArray(models)).toBeTrue();
    expect(models.length).toBe(2);
    expect(models[0]).toHaveProperty("name");
  });

  it("should get a device model by ID (GET /device-models/:id)", async () => {
    const newModel = await mockRepository.create({ name: "Single Model", brand: "Single Brand" });
    createdModelId = newModel.id;

    const response = await app.handle(
      new Request(`http://localhost/device-models/${createdModelId}`, { method: "GET" })
    );

    expect(response.status).toBe(200);
    const model = await response.json();
    expect(model).toHaveProperty("id", createdModelId);
    expect(model.name).toBe("Single Model");
  });

  it("should return 404 for non-existent device model (GET /device-models/:id)", async () => {
    const response = await app.handle(
      new Request("http://localhost/device-models/00000000-0000-0000-0000-000000000000", { method: "GET" })
    );
    expect(response.status).toBe(404);
  });

  it("should update a device model (PATCH /device-models/:id)", async () => {
    const newModel = await mockRepository.create({ name: "Updatable", brand: "Brand" });
    createdModelId = newModel.id;

    const response = await app.handle(
      new Request(`http://localhost/device-models/${createdModelId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: "New Category" }),
      })
    );

    expect(response.status).toBe(200);
    const updatedModel = await response.json();
    expect(updatedModel).toHaveProperty("id", createdModelId);
    expect(updatedModel.category).toBe("New Category");
  });

  it("should soft delete a device model (DELETE /device-models/:id)", async () => {
    const newModel = await mockRepository.create({ name: "Deletable", brand: "Brand" });
    createdModelId = newModel.id;

    const response = await app.handle(
      new Request(`http://localhost/device-models/${createdModelId}`, { method: "DELETE" })
    );
    expect(response.status).toBe(200);
    const message = await response.json();
    expect(message.message).toBe("Device model soft deleted successfully");

    // Verify it's soft deleted (should not appear in findAll)
    const allModelsResponse = await app.handle(
      new Request("http://localhost/device-models", { method: "GET" })
    );
    const allModels = await allModelsResponse.json();
    expect(allModels.some((model: any) => model.id === createdModelId)).toBeFalse();

    // Verify it's not found by findById
    const findByIdResponse = await app.handle(
        new Request(`http://localhost/device-models/${createdModelId}`, { method: "GET" })
    );
    expect(findByIdResponse.status).toBe(404);
  });
});