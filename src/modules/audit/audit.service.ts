import { AuditRepository, CreateAuditLogDto } from './audit.repository';

export class AuditService {
  private repository: AuditRepository;

  constructor(repository: AuditRepository) {
    this.repository = repository;
  }

  async log(data: CreateAuditLogDto, tx?: any) {
    return this.repository.create(data, tx);
  }

  async findAll() {
    return this.repository.findAll();
  }
}
