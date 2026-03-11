import { RmaRepository } from './rma.repository';
import { DevicesRepository } from '../devices/devices.repository';
import { AuditService } from '../audit/audit.service';
import { CreateRmaDto } from './rma.validator';
import { AppError } from '../../utils/errors';

export class RmaService {
  constructor(
    private rmaRepository: RmaRepository,
    private devicesRepository: DevicesRepository,
    private auditService: AuditService,
  ) {}

  async create(data: CreateRmaDto, performedBy: string = 'System') {
    const device = await this.devicesRepository.findById(data.deviceId);
    if (!device) throw new AppError('Device not found', 404);
    if (device.status === 'RMA') throw new AppError('Device is already in RMA status', 400);

    const rmaRecord = await this.rmaRepository.create(data);
    await this.devicesRepository.update(data.deviceId, { status: 'RMA' });
    await this.auditService.log({
      entityName: 'device_rma',
      entityId: rmaRecord.id,
      action: 'CREATE',
      performedBy,
    });
    return rmaRecord;
  }

  async findAll() {
    return this.rmaRepository.findAll();
  }

  async findById(id: string) {
    return this.rmaRepository.findById(id);
  }
}
