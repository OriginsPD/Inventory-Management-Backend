import { PromotionsRepository } from './promotions.repository';
import { DevicesRepository } from '../devices/devices.repository';
import { AuditService } from '../audit/audit.service';
import { CreatePromotionDto } from './promotions.validator';
import { db } from '../../db';

export class PromotionsService {
  private repository: PromotionsRepository;
  private devicesRepository: DevicesRepository;
  private auditService: AuditService;

  constructor(repository: PromotionsRepository, devicesRepository: DevicesRepository, auditService: AuditService) {
    this.repository = repository;
    this.devicesRepository = devicesRepository;
    this.auditService = auditService;
  }

  async create(data: CreatePromotionDto) {
    return await db.transaction(async (tx) => {
      const device = await this.devicesRepository.findById(data.deviceId);
      if (!device) throw new Error('Device not found');
      if (device.status !== 'IN_STOCK') throw new Error('Only IN_STOCK devices can be moved to promotional');

      const newPromo = await this.repository.create(data);
      await this.devicesRepository.update(data.deviceId, { status: 'PROMOTIONAL' });

      await this.auditService.log({
        entityName: 'promotions',
        entityId: newPromo.id,
        action: 'CREATE',
        performedBy: data.approvedBy,
      });

      return newPromo;
    });
  }

  async findAll() {
    return this.repository.findAll();
  }

  async findById(id: string) {
    return this.repository.findById(id);
  }

  async remove(id: string) {
    return this.repository.remove(id);
  }
}
