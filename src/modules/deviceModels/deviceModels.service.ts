import { DeviceModelsRepository } from './deviceModels.repository';
import { CreateDeviceModelDto, UpdateDeviceModelDto } from './deviceModels.validator';
import { AuditService } from '../audit/audit.service';

export class DeviceModelsService {
  private repository: DeviceModelsRepository;
  private auditService: AuditService;

  constructor(repository: DeviceModelsRepository, auditService: AuditService) {
    this.repository = repository;
    this.auditService = auditService;
  }

  async create(data: CreateDeviceModelDto) {
    const newModel = await this.repository.create(data);
    await this.auditService.log({
      entityName: 'device_models',
      entityId: newModel.id,
      action: 'CREATE',
      performedBy: 'ADMIN', // Placeholder, would ideally come from context
    });
    return newModel;
  }

  async findAll() {
    return this.repository.findAll();
  }

  async findById(id: string) {
    return this.repository.findById(id);
  }

  async update(id: string, data: UpdateDeviceModelDto) {
    const updatedModel = await this.repository.update(id, data);
    if (updatedModel) {
        await this.auditService.log({
          entityName: 'device_models',
          entityId: id,
          action: 'UPDATE',
          performedBy: 'ADMIN',
        });
    }
    return updatedModel;
  }

  async remove(id: string) {
    const deletedModel = await this.repository.remove(id);
    if (deletedModel) {
        await this.auditService.log({
          entityName: 'device_models',
          entityId: id,
          action: 'DELETE',
          performedBy: 'ADMIN',
        });
    }
    return deletedModel;
  }
}
