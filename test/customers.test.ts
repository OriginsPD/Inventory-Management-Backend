import { describe, it, expect, beforeEach } from "bun:test";
import { Elysia } from "elysia";
import { createCustomersRoutes } from "../src/modules/customers/customers.route";
import { CustomersService } from "../src/modules/customers/customers.service";
import { CreateCustomerDto, UpdateCustomerDto } from "../src/modules/customers/customers.validator";

// --- Mock CustomersRepository ---
class MockCustomersRepository {
  private store: any[] = [];

  async create(data: CreateCustomerDto) {
    const newCustomer = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
      ...data,
    };
    this.store.push(newCustomer);
    return newCustomer;
  }

  async findAll() {
    return this.store.filter(item => !item.deletedAt);
  }

  async findById(id: string) {
    return this.store.find(item => item.id === id && !item.deletedAt);
  }

  async update(id: string, data: UpdateCustomerDto) {
    const index = this.store.findIndex(item => item.id === id && !item.deletedAt);
    if (index !== -1) {
      this.store[index] = { ...this.store[index], ...data, updatedAt: new Date().toISOString() };
      return this.store[index];
    }
    return null;
  }

  async remove(id: string) {
    const index = this.store.findIndex(item => item.id === id && !item.deletedAt);
    if (index !== -1) {
      this.store[index] = { ...this.store[index], deletedAt: new Date().toISOString() };
      return this.store[index];
    }
    return null;
  }

  reset() {
    this.store = [];
  }
}

describe("Customers API", () => {
  let app: Elysia;
  let mockRepository: MockCustomersRepository;
  let createdCustomerId: string;

  beforeEach(() => {
    mockRepository = new MockCustomersRepository();
    mockRepository.reset();
    const mockAuditService = { log: async () => ({}) } as any;
    const customersService = new CustomersService(mockRepository as any, mockAuditService);
    app = new Elysia().use(createCustomersRoutes(customersService));
    createdCustomerId = '';
  });

  it("should create a new customer (POST /customers)", async () => {
    const response = await app.handle(
      new Request("http://localhost/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "John Doe",
          email: "john.doe@example.com",
          phone: "123-456-7890",
        }),
      })
    );

    expect(response.status).toBe(201);
    const customer = await response.json();
    expect(customer).toHaveProperty("id");
    expect(customer.name).toBe("John Doe");
    createdCustomerId = customer.id;
  });

  it("should get all customers (GET /customers)", async () => {
    await mockRepository.create({ name: "Jane Doe" });
    await mockRepository.create({ name: "Alice Smith" });

    const response = await app.handle(
      new Request("http://localhost/customers", { method: "GET" })
    );

    expect(response.status).toBe(200);
    const customers = await response.json();
    expect(Array.isArray(customers)).toBeTrue();
    expect(customers.length).toBe(2);
    expect(customers[0]).toHaveProperty("name");
  });

  it("should get a customer by ID (GET /customers/:id)", async () => {
    const newCustomer = await mockRepository.create({ name: "Single Customer" });
    createdCustomerId = newCustomer.id;

    const response = await app.handle(
      new Request(`http://localhost/customers/${createdCustomerId}`, { method: "GET" })
    );

    expect(response.status).toBe(200);
    const customer = await response.json();
    expect(customer).toHaveProperty("id", createdCustomerId);
    expect(customer.name).toBe("Single Customer");
  });

  it("should return 404 for non-existent customer (GET /customers/:id)", async () => {
    const response = await app.handle(
      new Request("http://localhost/customers/00000000-0000-0000-0000-000000000000", { method: "GET" })
    );
    expect(response.status).toBe(404);
  });

  it("should update a customer (PATCH /customers/:id)", async () => {
    const newCustomer = await mockRepository.create({ name: "Updatable Customer" });
    createdCustomerId = newCustomer.id;

    const response = await app.handle(
      new Request(`http://localhost/customers/${createdCustomerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: "987-654-3210" }),
      })
    );

    expect(response.status).toBe(200);
    const updatedCustomer = await response.json();
    expect(updatedCustomer).toHaveProperty("id", createdCustomerId);
    expect(updatedCustomer.phone).toBe("987-654-3210");
  });

  it("should soft delete a customer (DELETE /customers/:id)", async () => {
    const newCustomer = await mockRepository.create({ name: "Deletable Customer" });
    createdCustomerId = newCustomer.id;

    const response = await app.handle(
      new Request(`http://localhost/customers/${createdCustomerId}`, { method: "DELETE" })
    );
    expect(response.status).toBe(200);
    const message = await response.json();
    expect(message.message).toBe("Customer soft deleted successfully");

    const allCustomersResponse = await app.handle(
      new Request("http://localhost/customers", { method: "GET" })
    );
    const allCustomers = await allCustomersResponse.json();
    expect(allCustomers.some((customer: any) => customer.id === createdCustomerId)).toBeFalse();

    const findByIdResponse = await app.handle(
        new Request(`http://localhost/customers/${createdCustomerId}`, { method: "GET" })
    );
    expect(findByIdResponse.status).toBe(404);
  });
});
