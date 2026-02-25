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
    );
};
