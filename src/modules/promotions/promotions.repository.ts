import { db } from '../../db';
import { promotions } from '../../db/schema';
import { eq } from 'drizzle-orm';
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

  async findById(id: string, tx: any = db) {
    const [promo] = await tx.select().from(promotions).where(eq(promotions.id, id)).limit(1);
    return promo;
  }

  async remove(id: string, tx: any = db) {
    const [deleted] = await tx.delete(promotions).where(eq(promotions.id, id)).returning();
    return deleted;
  }
}
