import { Elysia, t } from "elysia";
import { swagger } from "@elysiajs/swagger";
import { cors } from "@elysiajs/cors";
import { loggerMiddleware } from "./middleware/logger";
import { authMiddleware } from "./middleware/auth";
import { auth } from "./lib/auth";
import { AppError } from "./utils/errors";

// Device Models Module Imports
import { createDeviceModelsRoutes } from "./modules/deviceModels/deviceModels.route";
import { DeviceModelsRepository } from "./modules/deviceModels/deviceModels.repository";
import { DeviceModelsService } from "./modules/deviceModels/deviceModels.service";

// Devices Module Imports
import { createDevicesRoutes } from "./modules/devices/devices.route";
import { DevicesRepository } from "./modules/devices/devices.repository";
import { DeviceRelationshipsRepository } from "./modules/devices/deviceRelationships.repository";
import { DevicesService } from "./modules/devices/devices.service";

// Customers Module Imports
import { createCustomersRoutes } from "./modules/customers/customers.route";
import { CustomersRepository } from "./modules/customers/customers.repository";
import { CustomersService } from "./modules/customers/customers.service";

// Dispatches Module Imports
import { createDispatchesRoutes } from "./modules/dispatches/dispatches.route";
import { DispatchesRepository } from "./modules/dispatches/dispatches.repository";
import { DispatchesService } from "./modules/dispatches/dispatches.service";

// Device Testing Module Imports
import { createDeviceTestingRoutes } from "./modules/deviceTesting/deviceTesting.route";
import { DeviceTestingRepository } from "./modules/deviceTesting/deviceTesting.repository";
import { DeviceTestingService } from "./modules/deviceTesting/deviceTesting.service";

// Device Damage Module Imports
import { createDeviceDamageRoutes } from "./modules/deviceDamage/deviceDamage.route";
import { DeviceDamageRepository } from "./modules/deviceDamage/deviceDamage.repository";
import { DeviceDamageService } from "./modules/deviceDamage/deviceDamage.service";

// Device Replacement Module Imports
import { createDeviceReplacementRoutes } from "./modules/deviceReplacement/deviceReplacement.route";
import { DeviceReplacementRepository } from "./modules/deviceReplacement/deviceReplacement.repository";
import { DeviceReplacementService } from "./modules/deviceReplacement/deviceReplacement.service";

// Promotions Module Imports
import { createPromotionsRoutes } from "./modules/promotions/promotions.route";
import { PromotionsRepository } from "./modules/promotions/promotions.repository";
import { PromotionsService } from "./modules/promotions/promotions.service";

// Reports Module Imports
import { createReportsRoutes } from "./modules/reports/reports.route";
import { ReportsService } from "./modules/reports/reports.service";

// Audit Module Imports
import { createAuditRoutes } from "./modules/audit/audit.route";
import { AuditRepository } from "./modules/audit/audit.repository";
import { AuditService } from "./modules/audit/audit.service";

// Users Module Imports
import { createUsersRoutes } from "./modules/users/users.route";
import { UsersRepository } from "./modules/users/users.repository";
import { UsersService } from "./modules/users/users.service";

// RMA Module Imports
import { createRmaRoutes } from "./modules/rma/rma.route";
import { RmaRepository } from "./modules/rma/rma.repository";
import { RmaService } from "./modules/rma/rma.service";

// Instantiate Repositories
const deviceModelsRepository = new DeviceModelsRepository();
const devicesRepository = new DevicesRepository();
const deviceRelationshipsRepository = new DeviceRelationshipsRepository();
const customersRepository = new CustomersRepository();
const dispatchesRepository = new DispatchesRepository();
const deviceTestingRepository = new DeviceTestingRepository();
const deviceDamageRepository = new DeviceDamageRepository();
const deviceReplacementRepository = new DeviceReplacementRepository();
const promotionsRepository = new PromotionsRepository();
const auditRepository = new AuditRepository();
const usersRepository = new UsersRepository();
const rmaRepository = new RmaRepository();

// Instantiate Services
const auditService = new AuditService(auditRepository);
const deviceModelsService = new DeviceModelsService(deviceModelsRepository, auditService);
const devicesService = new DevicesService(devicesRepository, deviceModelsRepository, deviceRelationshipsRepository, auditService);
const customersService = new CustomersService(customersRepository, auditService);
const dispatchesService = new DispatchesService(dispatchesRepository, devicesRepository, customersRepository, auditService);
const deviceTestingService = new DeviceTestingService(deviceTestingRepository, devicesRepository, auditService);
const deviceDamageService = new DeviceDamageService(deviceDamageRepository, devicesRepository, auditService);
const deviceReplacementService = new DeviceReplacementService(deviceReplacementRepository, devicesRepository, auditService);
const promotionsService = new PromotionsService(promotionsRepository, devicesRepository, auditService);
const reportsService = new ReportsService();
const usersService = new UsersService(usersRepository, auditService);
const rmaService = new RmaService(rmaRepository, devicesRepository, auditService);

const app = new Elysia()
  .use(loggerMiddleware)
  .onError(({ code, error, set }) => {
    if (error instanceof AppError) {
        set.status = error.statusCode;
        return { message: error.message };
    }

    const message = error.message;

    if (code === 'NOT_FOUND' || message.includes('NOT_FOUND') || message.includes('not found')) {
      set.status = 404;
      return { message: message.replace('NOT_FOUND: ', '') };
    }

    if (code === 'VALIDATION' || message.includes('VALIDATION_ERROR') || message.includes('already') || message.includes('must be') || message.includes('invalid') || message.includes('not eligible')) {
        set.status = 400;
        return { message: message.replace('VALIDATION_ERROR: ', '') };
    }

    if (code === 'UNAUTHORIZED' || message.includes('Unauthorized')) {
        set.status = 401;
        return { message: 'Unauthorized access' };
    }

    if (code === 'FORBIDDEN' || message.includes('Forbidden')) {
        set.status = 403;
        return { message: 'Access forbidden' };
    }

    set.status = 500;
    return { 
      message: 'Internal Server Error', 
      details: process.env.NODE_ENV === 'development' ? message : undefined 
    };
  })
  .use(swagger())
  .use(cors({
    origin: 'http://localhost:9000',
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization']
  }))
  .all("/api/auth/*", ({ request }) => auth.handler(request))
  .use(authMiddleware)
  .use(createDeviceModelsRoutes(deviceModelsService))
  .use(createDevicesRoutes(devicesService))
  .use(createCustomersRoutes(customersService))
  .use(createDispatchesRoutes(dispatchesService))
  .use(createDeviceTestingRoutes(deviceTestingService))
  .use(createDeviceDamageRoutes(deviceDamageService))
  .use(createDeviceReplacementRoutes(deviceReplacementService))
  .use(createPromotionsRoutes(promotionsService))
  .use(createReportsRoutes(reportsService))
  .use(createAuditRoutes(auditService))
  .use(createUsersRoutes(usersService))
  .use(createRmaRoutes(rmaService))
  .get("/proof/:filename", ({ set }) => {
    set.headers['Content-Type'] = 'application/pdf';
    set.headers['Content-Disposition'] = 'inline; filename="proof.pdf"';
    const base64PDF = 'JVBERi0xLjEKMSAwIG9iajw8L1R5cGUvQ2F0YWxvZy9QYWdlcyAyIDAgUj4+ZW5kb2JqMiAwIG9iajw8L1R5cGUvUGFnZXMvS2lkc1szIDAgUl0vQ291bnQgMT4+ZW5kb2JqMyAwIG9iajw8L1R5cGUvUGFnZS9QYXJlbnQgMiAwIFIvTWVkaWFCb3hbMCAwIDYxMiA3OTJdL0NvbnRlbnRzIDQgMCBSPj5lbmRvYmo0IDAgb2JqPDwvTGVuZ3RoIDI0Pj5zdHJlYW0KQlQgL0YxIDEyIFRmIDAgMCBUZCAoUExBQ0VIT0xERVIgUERSKSBUaiBFVAplbmRzdHJlYW0KZW5kb2JqCnRyYWlsZXI8PC9Sb290IDEgMCBSPj4KJSVFT0Y=';
    return Buffer.from(base64PDF, 'base64');
  })
  .get("/", () => "Hello from Inventory Management API")
  .get("/health", () => ({ status: "ok", timestamp: new Date().toISOString() }))
  .listen({
    port: Number(process.env.PORT) || 3000,
    hostname: '0.0.0.0'
  });

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
