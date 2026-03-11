import { DispatchesRepository } from './dispatches.repository';
import { DevicesRepository } from '../devices/devices.repository';
import { CustomersRepository } from '../customers/customers.repository';
import { CreateDispatchDto } from './dispatches.validator';
import { db } from '../../db';
import { deviceStatusEnum, dispatchItems } from '../../db/schema';
import { AuditService } from '../audit/audit.service';
import { eq } from 'drizzle-orm';

export class DispatchesService {
  private dispatchesRepository: DispatchesRepository;
  private devicesRepository: DevicesRepository;
  private customersRepository: CustomersRepository;
  private auditService: AuditService;

  constructor(
    dispatchesRepository: DispatchesRepository,
    devicesRepository: DevicesRepository,
    customersRepository: CustomersRepository,
    auditService: AuditService
  ) {
    this.dispatchesRepository = dispatchesRepository;
    this.devicesRepository = devicesRepository;
    this.customersRepository = customersRepository;
    this.auditService = auditService;
  }

  async create(data: CreateDispatchDto) {
    const { deviceId, deviceIds, customerId } = data;
    const finalDeviceIds = deviceIds || (deviceId ? [deviceId] : []);

    if (finalDeviceIds.length === 0) {
        throw new Error("VALIDATION_ERROR: No devices provided for dispatch.");
    }

    return await db.transaction(async (tx) => {
      // 1. Validate all devices
      for (const id of finalDeviceIds) {
          const device = await this.devicesRepository.findById(id, tx);
          if (!device) throw new Error(`NOT_FOUND: Device with ID ${id} not found.`);
          if (device.status !== 'IN_STOCK') {
              throw new Error(`VALIDATION_ERROR: Device ${device.identifier} is not IN_STOCK. Current status: ${device.status}`);
          }
      }

      // 2. Validate customer
      const customer = await this.customersRepository.findById(customerId, tx);
      if (!customer) throw new Error(`NOT_FOUND: Customer with ID ${customerId} not found.`);

      // 3. Create Dispatch Header
      const { deviceIds: _, ...headerData } = data;
      const newDispatch = await this.dispatchesRepository.create({
          ...headerData,
          deviceId: finalDeviceIds[0] // Set first device as primary for legacy/summary
      } as any, tx);

      // 4. Create Dispatch Items & Update Device Status
      for (const id of finalDeviceIds) {
          await tx.insert(dispatchItems).values({
              dispatchId: newDispatch.id,
              deviceId: id
          });
          await this.devicesRepository.update(id, { status: 'DISPATCHED' }, tx);
          await this.auditService.log({
            entityName: 'devices', entityId: id,
            action: 'STATUS_CHANGED_TO_DISPATCHED',
            performedBy: data.dispatchedBy,
          }, tx);
      }

      // 5. Audit Log
      await this.auditService.log({
        entityName: 'dispatches',
        entityId: newDispatch.id,
        action: 'BATCH_DISPATCH',
        performedBy: data.dispatchedBy,
      }, tx);

      return newDispatch;
    });
  }

  async findAll() {
    return this.dispatchesRepository.findAll();
  }

  async findById(id: string) {
    return this.dispatchesRepository.findById(id);
  }

  async findItemsByDispatchId(id: string) {
    return this.dispatchesRepository.findItemsByDispatchId(id);
  }

  async update(id: string, data: any) {
    const updated = await this.dispatchesRepository.update(id, data);
    if (updated) {
        await this.auditService.log({
            entityName: 'dispatches',
            entityId: id,
            action: 'UPDATE',
            performedBy: 'INVENTORY_OFFICER',
        });
    }
    return updated;
  }

  async remove(id: string) {
    return await db.transaction(async (tx) => {
        // 1. Find all items in this dispatch
        const items = await tx.select().from(dispatchItems).where(eq(dispatchItems.dispatchId, id));
        
        // 2. Revert device statuses to IN_STOCK
        for (const item of items) {
            await this.devicesRepository.update(item.deviceId, { status: 'IN_STOCK' }, tx);
            await this.auditService.log({
                entityName: 'devices', entityId: item.deviceId,
                action: 'STATUS_REVERTED_TO_IN_STOCK',
                performedBy: 'SYSTEM',
            }, tx);
        }

        // 3. Delete dispatch items
        await tx.delete(dispatchItems).where(eq(dispatchItems.dispatchId, id));

        // 4. Delete the dispatch record
        const deleted = await this.dispatchesRepository.remove(id, tx);

        if (deleted) {
            await this.auditService.log({
                entityName: 'dispatches',
                entityId: id,
                action: 'DELETE_AND_REVERT',
                performedBy: 'INVENTORY_OFFICER',
            }, tx);
        }

        return deleted;
    });
  }
}
