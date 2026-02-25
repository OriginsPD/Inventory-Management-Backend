import { DevicesRepository } from './devices.repository';
import { CreateDeviceDto, UpdateDeviceDto, StockRefillDto } from './devices.validator';
import { DeviceModelsRepository } from '../deviceModels/deviceModels.repository';
import { AuditService } from '../audit/audit.service';
import { db } from '../../db';
import { stockRefills } from '../../db/schema';

export class DevicesService {
  private devicesRepository: DevicesRepository;
  private deviceModelsRepository: DeviceModelsRepository;
  private auditService: AuditService;

  constructor(
    devicesRepository: DevicesRepository, 
    deviceModelsRepository: DeviceModelsRepository,
    auditService: AuditService
  ) {
    this.devicesRepository = devicesRepository;
    this.deviceModelsRepository = deviceModelsRepository;
    this.auditService = auditService;
  }

  async create(data: CreateDeviceDto) {
    const newDevice = await this.devicesRepository.create(data);
    await this.auditService.log({
      entityName: 'devices',
      entityId: newDevice.id,
      action: 'CREATE',
      performedBy: 'INVENTORY_OFFICER',
    });
    return newDevice;
  }

  async findAll() {
    return this.devicesRepository.findAll();
  }

  async findById(id: string) {
    return this.devicesRepository.findById(id);
  }

  async update(id: string, data: UpdateDeviceDto) {
    const updatedDevice = await this.devicesRepository.update(id, data);
    if (updatedDevice) {
        await this.auditService.log({
          entityName: 'devices',
          entityId: id,
          action: 'UPDATE',
          performedBy: 'INVENTORY_OFFICER',
        });
    }
    return updatedDevice;
  }

  async remove(id: string) {
    const deletedDevice = await this.devicesRepository.remove(id);
    if (deletedDevice) {
        await this.auditService.log({
          entityName: 'devices',
          entityId: id,
          action: 'DELETE',
          performedBy: 'INVENTORY_OFFICER',
        });
    }
    return deletedDevice;
  }

  async refillStock(data: StockRefillDto) {
    const { modelId, quantity, identifiers, carrier, activationDate, planExpiryDate, firmwareVersion, hardwareRevision } = data;

    return await db.transaction(async (tx) => {
      const deviceModel = await this.deviceModelsRepository.findById(modelId, tx);
      if (!deviceModel) {
        throw new Error(`Device model with ID ${modelId} not found.`);
      }

      let devicesToCreate: any[] = [];
      
      if (identifiers && identifiers.length > 0) {
        // 1. De-duplicate input list
        const uniqueIdentifiers = [...new Set(identifiers.map(id => id.trim()))];
        
        // 2. Check for existing identifiers in database
        const existing = await this.devicesRepository.findByIdentifiers(uniqueIdentifiers, tx);
        if (existing.length > 0) {
            const dupList = existing.map(e => e.identifier).join(", ");
            throw new Error(`VALIDATION_ERROR: The following identifiers already exist in the system: ${dupList}`);
        }

        devicesToCreate = uniqueIdentifiers.map(idStr => ({
          identifier: idStr,
          modelId: modelId,
          status: 'IN_STOCK',
          carrier,
          activationDate: activationDate ? new Date(activationDate) : null,
          planExpiryDate: planExpiryDate ? new Date(planExpiryDate) : null,
          firmwareVersion,
          hardwareRevision,
        }));
      } else if (quantity) {
        devicesToCreate = Array.from({ length: quantity }).map(() => ({
          identifier: `ID-${crypto.randomUUID().substring(0, 10).toUpperCase()}`,
          modelId: modelId,
          status: 'IN_STOCK',
          carrier,
          activationDate: activationDate ? new Date(activationDate) : null,
          planExpiryDate: planExpiryDate ? new Date(planExpiryDate) : null,
          firmwareVersion,
          hardwareRevision,
        }));
      }

      if (devicesToCreate.length === 0) {
        throw new Error("No devices to create. Provide either quantity or a list of identifiers.");
      }

      // 1. Record the refill in the history table
      await tx.insert(stockRefills).values({
        modelId,
        quantity: devicesToCreate.length,
        receivedDate: new Date(),
        receivedBy: 'INVENTORY_OFFICER',
      });

      // 2. Create the devices
      const createdDevices = await this.devicesRepository.createMany(devicesToCreate, tx);
      
      // 3. Log batch creation for audit
      await this.auditService.log({
        entityName: 'devices',
        entityId: modelId, // Use modelId as the anchor for the batch refill
        action: 'BATCH_CREATE_VIA_REFILL',
        performedBy: 'INVENTORY_OFFICER',
      }, tx);

      return createdDevices;
    });
  }
}
