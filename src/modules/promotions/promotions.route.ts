import { Elysia, t } from 'elysia';
import { PromotionsService } from './promotions.service';
import { createPromotionSchema } from './promotions.validator';

export const createPromotionsRoutes = (service: PromotionsService) => {
  return new Elysia({ prefix: '/promotions' })
    .post(
      '/',
      async ({ body, set }) => {
        try {
          return await service.create(body);
        } catch (error) {
          set.status = 500;
          return { message: 'Failed to create promotion', error: (error as Error).message };
        }
      },
      {
        body: createPromotionSchema,
        detail: { tags: ['Promotions'] }
      }
    )
    .get(
      '/',
      async () => {
        return service.findAll();
      },
      {
        detail: { tags: ['Promotions'] }
      }
    )
    .get(
      '/:id',
      async ({ params, set }) => {
        const p = await service.findById(params.id);
        if (!p) { set.status = 404; return { message: 'Promotion not found' }; }
        return p;
      },
      { params: t.Object({ id: t.String() }), detail: { tags: ['Promotions'] } }
    )
    .delete(
      '/:id',
      async ({ params, set }) => {
        const deleted = await service.remove(params.id);
        if (!deleted) { set.status = 404; return { message: 'Promotion not found' }; }
        return { message: 'Promotion deleted' };
      },
      { params: t.Object({ id: t.String() }), detail: { tags: ['Promotions'] } }
    );
};
