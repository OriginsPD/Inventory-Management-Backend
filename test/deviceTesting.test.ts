import { describe, it, expect, beforeEach } from "bun:test";
import { Elysia } from "elysia";
import { createDeviceTestingRoutes } from "../src/modules/deviceTesting/deviceTesting.route";
import { DeviceTestingService } from "../src/modules/deviceTesting/deviceTesting.service";
import { StartDeviceTestDto, CompleteDeviceTestDto } from "../src/modules/deviceTesting/deviceTesting.validator";
import { deviceStatusEnum } from "../src/db/schema";

// Mock Repositories
class MockDeviceTestingRepository {
  private store: any[] = [];
  async create(data: any) {
    const newTest = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...data };
    this.store.push(newTest);
    return newTest;
  }
  async findById(id: string) { return this.store.find(t => t.id === id); }
  async findAll() { return this.store; }
  async update(id: string, data: any) {
    const index = this.store.findIndex(t => t.id === id);
    if (index !== -1) {
      this.store[index] = { ...this.store[index], ...data, updatedAt: new Date().toISOString() };
      return this.store[index];
    }
    return null;
  }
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

describe("Device Testing API", () => {
  let app: Elysia;
  let mockDeviceTestingRepository: MockDeviceTestingRepository;
  let mockDevicesRepository: MockDevicesRepository;
  let createdDeviceId: string;

  beforeEach(async () => {
    mockDeviceTestingRepository = new MockDeviceTestingRepository();
    mockDevicesRepository = new MockDevicesRepository();
    
    mockDeviceTestingRepository.reset();
    mockDevicesRepository.reset();

    // Mock db.transaction to simply execute the callback immediately for tests
    dbModule.db.transaction = async (cb: (tx: any) => Promise<any>) => {
      // Simulate a transaction by executing the callback
      // and directly affecting the mock repositories.
      // In a real scenario, 'tx' would be a transaction-bound db instance.
      // For mocks, we just let the callback modify the main mock repos.
      try {
        const result = await cb({ /* mock tx object if needed by repo */ });
        return result;
      } catch (e) {
        throw e; // Re-throw to simulate transaction rollback
      }
    };

    // Create a dummy device for testing
    const dummyDevice = await mockDevicesRepository.create({ imei: 'TEST-DEV-1', modelId: crypto.randomUUID(), status: 'IN_STOCK' });
    createdDeviceId = dummyDevice.id;

    const mockAuditService = { log: async () => ({}) } as any;
    const deviceTestingService = new DeviceTestingService(
      mockDeviceTestingRepository as any,
      mockDevicesRepository as any,
      mockAuditService
    );
    app = new Elysia().use(createDeviceTestingRoutes(deviceTestingService));
  });

  it("should start a new device test (POST /testing/start)", async () => {
    const startData: StartDeviceTestDto = {
      deviceId: createdDeviceId,
      handedTo: "Technician A",
      authCode: "ABC123",
    };

    const response = await app.handle(
      new Request("http://localhost/testing/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(startData),
      })
    );

    expect(response.status).toBe(201);
    const testRecord = await response.json();
    expect(testRecord).toHaveProperty("id");
    expect(testRecord.deviceId).toBe(createdDeviceId);
    expect(testRecord.result).toBeUndefined(); // Result should be null/undefined initially

    // Verify device status was updated to TESTING
    const updatedDevice = await mockDevicesRepository.findById(createdDeviceId);
    expect(updatedDevice?.status).toBe("TESTING");
  });

  it("should return 500 if device not eligible for testing (POST /testing/start)", async () => {
    // Set device status to DAMAGED
    await mockDevicesRepository.update(createdDeviceId, { status: 'DAMAGED' });

    const startData: StartDeviceTestDto = {
      deviceId: createdDeviceId,
      handedTo: "Technician B",
    };

    const response = await app.handle(
      new Request("http://localhost/testing/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(startData),
      })
    );
    expect(response.status).toBe(500);
    const errorBody = await response.json();
    expect(errorBody.message).toContain("Failed to start device test");
    expect(errorBody.error).toContain("not eligible for testing");
  });

  it("should complete a device test with PASS and update device status to IN_STOCK (POST /testing/complete)", async () => {
    // First, start a test
    const startedTest = await mockDeviceTestingRepository.create({
      deviceId: createdDeviceId,
      handedTo: "Tech A",
      testDate: new Date(),
    });
    // Manually set device status to TESTING for this test scenario
    await mockDevicesRepository.update(createdDeviceId, { status: 'TESTING' });

    const completeData: CompleteDeviceTestDto = {
      testId: startedTest.id,
      result: "PASS",
      notes: "Passed all checks.",
    };

    const response = await app.handle(
      new Request("http://localhost/testing/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(completeData),
      })
    );

    expect(response.status).toBe(200);
    const completedTest = await response.json();
    expect(completedTest).toHaveProperty("id", startedTest.id);
    expect(completedTest.result).toBe("PASS");

    // Verify device status was updated to IN_STOCK
    const updatedDevice = await mockDevicesRepository.findById(createdDeviceId);
    expect(updatedDevice?.status).toBe("IN_STOCK");
  });

  it("should complete a device test with FAIL and update device status to DAMAGED (POST /testing/complete)", async () => {
    // First, start a test
    const startedTest = await mockDeviceTestingRepository.create({
      deviceId: createdDeviceId,
      handedTo: "Tech B",
      testDate: new Date(),
    });
    // Manually set device status to TESTING for this test scenario
    await mockDevicesRepository.update(createdDeviceId, { status: 'TESTING' });

    const completeData: CompleteDeviceTestDto = {
      testId: startedTest.id,
      result: "FAIL",
      notes: "Screen cracked.",
    };

    const response = await app.handle(
      new Request("http://localhost/testing/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(completeData),
      })
    );

    expect(response.status).toBe(200);
    const completedTest = await response.json();
    expect(completedTest).toHaveProperty("id", startedTest.id);
    expect(completedTest.result).toBe("FAIL");

    // Verify device status was updated to DAMAGED
    const updatedDevice = await mockDevicesRepository.findById(createdDeviceId);
    expect(updatedDevice?.status).toBe("DAMAGED");
  });

  it("should return 500 if test record not found for completion (POST /testing/complete)", async () => {
    const completeData: CompleteDeviceTestDto = {
      testId: crypto.randomUUID(), // Non-existent test ID
      result: "PASS",
      notes: "Test",
    };

    const response = await app.handle(
      new Request("http://localhost/testing/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(completeData),
      })
    );
    expect(response.status).toBe(500);
    const errorBody = await response.json();
    expect(errorBody.message).toContain("Failed to complete device test");
    expect(errorBody.error).toContain("Device test record with ID");
    expect(errorBody.error).toContain("not found");
  });

  it("should get all device test records (GET /testing)", async () => {
    await mockDeviceTestingRepository.create({ deviceId: createdDeviceId, handedTo: "Tech C", testDate: new Date(), result: "PASS" });

    const response = await app.handle(
      new Request("http://localhost/testing", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const records = await response.json();
    expect(Array.isArray(records)).toBeTrue();
    expect(records.length).toBe(1); // One record created in this test block
    expect(records[0]).toHaveProperty("deviceId", createdDeviceId);
  });

  it("should get a device test record by ID (GET /testing/:id)", async () => {
    const newTestRecord = await mockDeviceTestingRepository.create({ deviceId: createdDeviceId, handedTo: "Tech D", testDate: new Date() });

    const response = await app.handle(
      new Request(`http://localhost/testing/${newTestRecord.id}`, { method: "GET" })
    );

    expect(response.status).toBe(200);
    const record = await response.json();
    expect(record).toHaveProperty("id", newTestRecord.id);
    expect(record.deviceId).toBe(createdDeviceId);
  });
});
