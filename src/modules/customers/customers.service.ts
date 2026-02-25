import { CustomersRepository } from './customers.repository';
import { CreateCustomerDto, UpdateCustomerDto } from './customers.validator';
import { AuditService } from '../audit/audit.service';

export class CustomersService {
  private repository: CustomersRepository;
  private auditService: AuditService;

  constructor(repository: CustomersRepository, auditService: AuditService) {
    this.repository = repository;
    this.auditService = auditService;
  }

  async create(data: CreateCustomerDto) {
    const newCustomer = await this.repository.create(data);
    await this.auditService.log({
      entityName: 'customers',
      entityId: newCustomer.id,
      action: 'CREATE',
      performedBy: 'INVENTORY_OFFICER',
    });
    return newCustomer;
  }

  async findAll() {
    return this.repository.findAll();
  }

  async findById(id: string) {
    return this.repository.findById(id);
  }

  async update(id: string, data: UpdateCustomerDto) {
    const updatedCustomer = await this.repository.update(id, data);
    if (updatedCustomer) {
        await this.auditService.log({
          entityName: 'customers',
          entityId: id,
          action: 'UPDATE',
          performedBy: 'INVENTORY_OFFICER',
        });
    }
    return updatedCustomer;
  }

  async remove(id: string) {
    const deletedCustomer = await this.repository.remove(id);
    if (deletedCustomer) {
        await this.auditService.log({
          entityName: 'customers',
          entityId: id,
          action: 'DELETE',
          performedBy: 'INVENTORY_OFFICER',
        });
    }
    return deletedCustomer;
  }
}
