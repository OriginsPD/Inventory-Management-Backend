import { describe, it, expect, beforeEach } from "bun:test";
import { Elysia } from "elysia";
import { createDispatchesRoutes } from "../src/modules/dispatches/dispatches.route";
import { DispatchesService } from "../src/modules/dispatches/dispatches.service";
import { CreateDispatchDto } from "../src/modules/dispatches/dispatches.validator";
import { DispatchesRepository } from "../src/modules/dispatches/dispatches.repository";
import { DevicesRepository } from "../src/modules/devices/devices.repository";
import { CustomersRepository } from "../src/modules/customers/customers.repository";
import { db } from "../src/db";
import * as dbModule from '../src/db';
import { sql, eq } from 'drizzle-orm';

describe("Dispatches API", () => {
  let app: Elysia;
  let createdDeviceId: string;
  let createdCustomerId: string;

  beforeEach(async () => {
    // Setup mock transaction for the service to run immediately
    dbModule.db.transaction = (cb: any) => cb(db);

    const dispatchesRepository = new DispatchesRepository();
    const devicesRepository = new DevicesRepository();
    const customersRepository = new CustomersRepository();
    const mockAuditService = { log: async () => ({}) } as any;

    // Clean up DB before each test
    await db.execute(sql`TRUNCATE TABLE "dispatch_items", "dispatches", "devices", "customers", "device_models" CASCADE;`);

    // Create required data
    const [model] = await db.insert(require('../src/db/schema').deviceModels).values({
        name: "Test Model",
        brand: "Test Brand",
        assetType: "TRACKER"
    }).returning();

    const [device] = await db.insert(require('../src/db/schema').devices).values({
        identifier: "IMEI-DISPATCH-TEST",
        modelId: model.id,
        status: "IN_STOCK"
    }).returning();

    const [customer] = await db.insert(require('../src/db/schema').customers).values({
        name: "Test Customer"
    }).returning();

    createdDeviceId = device.id;
    createdCustomerId = customer.id;

    const dispatchesService = new DispatchesService(
      dispatchesRepository,
      devicesRepository,
      customersRepository,
      mockAuditService
    );
    app = new Elysia().use(createDispatchesRoutes(dispatchesService));
  });

  it("should create a new dispatch and update device status (POST /dispatches)", async () => {
    const dispatchData: CreateDispatchDto = {
      deviceIds: [createdDeviceId],
      customerId: createdCustomerId,
      dispatchDate: new Date().toISOString(),
      dispatchedBy: "Test User",
      location: "Warehouse A",
    };

    const response = await app.handle(
      new Request("http://localhost/dispatches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dispatchData),
      })
    );

    expect(response.status).toBe(201);
    const dispatch = await response.json();
    expect(dispatch).toHaveProperty("id");
    expect(dispatch.deviceId).toBe(createdDeviceId);
    expect(dispatch.customerId).toBe(createdCustomerId);

    // Verify device status was updated
    const [updatedDevice] = await db.select().from(require('../src/db/schema').devices).where(eq(require('../src/db/schema').devices.id, createdDeviceId));
    expect(updatedDevice?.status).toBe("DISPATCHED");
  });

  it("should return 404 if device not found (POST /dispatches)", async () => {
    const dispatchData: CreateDispatchDto = {
      deviceIds: [crypto.randomUUID()], // Non-existent device
      customerId: createdCustomerId,
      dispatchDate: new Date().toISOString(),
      dispatchedBy: "Test User",
    };

    const response = await app.handle(
      new Request("http://localhost/dispatches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dispatchData),
      })
    );
    expect(response.status).toBe(404);
    const errorBody = await response.json();
    expect(errorBody.message).toContain("not found");
  });

  it("should return 400 if device is not IN_STOCK (POST /dispatches)", async () => {
    // Update device status to something other than IN_STOCK
    await db.update(require('../src/db/schema').devices).set({ status: 'DAMAGED' }).where(eq(require('../src/db/schema').devices.id, createdDeviceId));

    const dispatchData: CreateDispatchDto = {
      deviceIds: [createdDeviceId],
      customerId: createdCustomerId,
      dispatchDate: new Date().toISOString(),
      dispatchedBy: "Test User",
    };

    const response = await app.handle(
      new Request("http://localhost/dispatches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dispatchData),
      })
    );
    expect(response.status).toBe(400);
    const errorBody = await response.json();
    expect(errorBody.message).toContain("is not IN_STOCK");
  });

  it("should get all dispatch records (GET /dispatches)", async () => {
    // Create one dispatch directly in DB
    const [newDispatch] = await db.insert(require('../src/db/schema').dispatches).values({
      deviceId: createdDeviceId,
      customerId: createdCustomerId,
      dispatchDate: new Date(),
      dispatchedBy: "Test User",
    }).returning();

    const response = await app.handle(
      new Request("http://localhost/dispatches", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const dispatches = await response.json();
    expect(Array.isArray(dispatches)).toBeTrue();
    expect(dispatches.length).toBe(1);
    expect(dispatches[0]).toHaveProperty("deviceId", createdDeviceId);
  });

  it("should get a dispatch record by ID (GET /dispatches/:id)", async () => {
    const [newDispatch] = await db.insert(require('../src/db/schema').dispatches).values({
      deviceId: createdDeviceId,
      customerId: createdCustomerId,
      dispatchDate: new Date(),
      dispatchedBy: "Test User",
    }).returning();

    const response = await app.handle(
      new Request(`http://localhost/dispatches/${newDispatch.id}`, { method: "GET" })
    );

    expect(response.status).toBe(200);
    const dispatch = await response.json();
    expect(dispatch).toHaveProperty("id", newDispatch.id);
    expect(dispatch.deviceId).toBe(createdDeviceId);
  });

  it("should return 404 for non-existent dispatch record (GET /dispatches/:id)", async () => {
    const response = await app.handle(
      new Request("http://localhost/dispatches/00000000-0000-0000-0000-000000000000", { method: "GET" })
    );
    expect(response.status).toBe(404);
  });
});
