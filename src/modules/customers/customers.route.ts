import { Elysia, t } from 'elysia';
import { CustomersService } from './customers.service';
import { createCustomerSchema, updateCustomerSchema, customerParamsSchema } from './customers.validator';

export const createCustomersRoutes = (customersService: CustomersService) => {
  return new Elysia({ prefix: '/customers' })
    .post(
      '/',
      async ({ body, set, user }) => {
        try {
          const newCustomer = await customersService.create(body, (user as any)?.name || (user as any)?.email || 'System');
          set.status = 201; // Created
          return newCustomer;
        } catch (error) {
          set.status = 500;
          return { message: 'Failed to create customer', error: (error as Error).message };
        }
      },
      {
        body: createCustomerSchema,
        detail: {
          summary: 'Create a new customer',
          tags: ['Customers'],
        }
      }
    )
    .get(
      '/',
      async () => {
        return customersService.findAll();
      },
      {
        detail: {
          summary: 'Get all customers',
          tags: ['Customers'],
        }
      }
    )
    .get(
      '/:id',
      async ({ params, set }) => {
        const customer = await customersService.findById(params.id);
        if (!customer) {
          set.status = 404;
          return { message: 'Customer not found' };
        }
        return customer;
      },
      {
        params: customerParamsSchema,
        detail: {
          summary: 'Get a customer by ID',
          tags: ['Customers'],
        }
      }
    )
    .patch(
      '/:id',
      async ({ params, body, set, user }) => {
        const updatedCustomer = await customersService.update(params.id, body, (user as any)?.name || (user as any)?.email || 'System');
        if (!updatedCustomer) {
          set.status = 404;
          return { message: 'Customer not found' };
        }
        return updatedCustomer;
      },
      {
        params: customerParamsSchema,
        body: updateCustomerSchema,
        detail: {
          summary: 'Update a customer by ID',
          tags: ['Customers'],
        }
      }
    )
    .delete(
      '/:id',
      async ({ params, set, user }) => {
        const deletedCustomer = await customersService.remove(params.id, (user as any)?.name || (user as any)?.email || 'System');
        if (!deletedCustomer) {
          set.status = 404;
          return { message: 'Customer not found or already deleted' };
        }
        return { message: 'Customer soft deleted successfully' };
      },
      {
        params: customerParamsSchema,
        detail: {
          summary: 'Soft delete a customer by ID',
          tags: ['Customers'],
        }
      }
    );
};
