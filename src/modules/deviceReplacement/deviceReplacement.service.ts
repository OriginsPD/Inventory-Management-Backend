import { DeviceReplacementRepository } from './deviceReplacement.repository';
import { DevicesRepository } from '../devices/devices.repository';
import { CreateDeviceReplacementDto } from './deviceReplacement.validator';
import { db } from '../../db';
import { AuditService } from '../audit/audit.service';

export class DeviceReplacementService {
  private deviceReplacementRepository: DeviceReplacementRepository;
  private devicesRepository: DevicesRepository;
  private auditService: AuditService;

  constructor(
    deviceReplacementRepository: DeviceReplacementRepository,
    devicesRepository: DevicesRepository,
    auditService: AuditService
  ) {
    this.deviceReplacementRepository = deviceReplacementRepository;
    this.devicesRepository = devicesRepository;
    this.auditService = auditService;
  }

  async create(data: CreateDeviceReplacementDto) {
    const { oldDeviceId, newDeviceId } = data;

    return await db.transaction(async (tx) => {
      const oldDevice = await this.devicesRepository.findById(oldDeviceId);
      if (!oldDevice) {
        throw new Error(`Old device with ID ${oldDeviceId} not found.`);
      }
      if (oldDevice.status === 'REPLACED') {
        throw new Error(`Old device with ID ${oldDeviceId} is already REPLACED.`);
      }

      const newDevice = await this.devicesRepository.findById(newDeviceId);
      if (!newDevice) {
        throw new Error(`New device with ID ${newDeviceId} not found.`);
      }
      if (newDevice.status !== 'IN_STOCK') {
        throw new Error(`New device with ID ${newDeviceId} is not IN_STOCK and cannot be used for replacement.`);
      }

      const newReplacementRecord = await this.deviceReplacementRepository.create(data, tx);

      await this.devicesRepository.update(oldDeviceId, { status: 'REPLACED' }, tx);

      // Clear paired device link on old device
      if (oldDevice.pairedDeviceId) {
        await this.devicesRepository.update(oldDevice.pairedDeviceId, { pairedDeviceId: null }, tx);
        await this.devicesRepository.update(oldDeviceId, { pairedDeviceId: null }, tx);
      }

      await this.devicesRepository.update(newDeviceId, { status: 'DISPATCHED' }, tx);

      // Audit Log
      await this.auditService.log({
        entityName: 'device_replacements',
        entityId: newReplacementRecord.id,
        action: 'CREATE',
        performedBy: 'INVENTORY_OFFICER',
      }, tx);

      return newReplacementRecord;
    });
  }

  async findAll() {
    return this.deviceReplacementRepository.findAll();
  }

  async findById(id: string) {
    return this.deviceReplacementRepository.findById(id);
  }
}
