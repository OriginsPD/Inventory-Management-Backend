import { DeviceDamageRepository } from './deviceDamage.repository';
import { DevicesRepository } from '../devices/devices.repository';
import { CreateDeviceDamageDto } from './deviceDamage.validator';
import { db } from '../../db';
import { AuditService } from '../audit/audit.service';

export class DeviceDamageService {
  private deviceDamageRepository: DeviceDamageRepository;
  private devicesRepository: DevicesRepository;
  private auditService: AuditService;

  constructor(
    deviceDamageRepository: DeviceDamageRepository,
    devicesRepository: DevicesRepository,
    auditService: AuditService
  ) {
    this.deviceDamageRepository = deviceDamageRepository;
    this.devicesRepository = devicesRepository;
    this.auditService = auditService;
  }

  async create(data: CreateDeviceDamageDto) {
    const { deviceId } = data;

    return await db.transaction(async (tx) => {
      const device = await this.devicesRepository.findById(deviceId);
      if (!device) {
        throw new Error(`Device with ID ${deviceId} not found.`);
      }

      const newDamageRecord = await this.deviceDamageRepository.create(data);

      if (device.status !== 'DAMAGED') {
        await this.devicesRepository.update(deviceId, { status: 'DAMAGED' });
      }

      // Audit Log
      await this.auditService.log({
        entityName: 'device_damage',
        entityId: newDamageRecord.id,
        action: 'CREATE',
        performedBy: data.reportedBy || 'SYSTEM',
      });

      return newDamageRecord;
    });
  }

  async findAll() {
    return this.deviceDamageRepository.findAll();
  }

  async findById(id: string) {
    return this.deviceDamageRepository.findById(id);
  }
}
