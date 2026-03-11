import { AuditRepository, CreateAuditLogDto, AuditQueryParams } from './audit.repository';

export class AuditService {
  private repository: AuditRepository;

  constructor(repository: AuditRepository) {
    this.repository = repository;
  }

  async log(data: CreateAuditLogDto, tx?: any) {
    return this.repository.create(data, tx);
  }

  async findAll(params: AuditQueryParams = {}) {
    return this.repository.findAll(params);
  }
}
