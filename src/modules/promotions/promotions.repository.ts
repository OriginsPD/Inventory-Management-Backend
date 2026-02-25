import { db } from '../../db';
import { promotions } from '../../db/schema';
import { CreatePromotionDto } from './promotions.validator';

export class PromotionsRepository {
  async create(data: CreatePromotionDto, tx: any = db) {
    const [newPromotion] = await tx.insert(promotions).values({
      ...data,
      promotionDate: data.promotionDate ? new Date(data.promotionDate) : new Date(),
    }).returning();
    return newPromotion;
  }

  async findAll(tx: any = db) {
    return await tx.select().from(promotions);
  }
}
