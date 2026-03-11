import { UsersRepository } from './users.repository';
import { UpdateUserRoleDto } from './users.validator';
import { AuditService } from '../audit/audit.service';

export class UsersService {
  constructor(
    private repository: UsersRepository,
    private auditService: AuditService,
  ) {}

  async findAll() {
    return this.repository.findAll();
  }

  async findById(id: string) {
    return this.repository.findById(id);
  }

  async updateRole(id: string, data: UpdateUserRoleDto, performedBy: string = 'System') {
    const updated = await this.repository.updateRole(id, data);
    if (updated) {
      await this.auditService.log({
        entityName: 'users',
        entityId: id,
        action: 'ROLE_UPDATED',
        performedBy,
      });
    }
    return updated;
  }
}
