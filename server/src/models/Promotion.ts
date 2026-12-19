import { Schema, model } from 'mongoose';

export type DiscountType = 'PERCENTAGE' | 'FLAT';

export interface IPromotion {
  code: string;
  title: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderValueInr: number;
  maxDiscountInr?: number;
  active: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const PromotionSchema = new Schema<IPromotion>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    discountType: { type: String, enum: ['PERCENTAGE', 'FLAT'], required: true },
    discountValue: { type: Number, required: true, min: 1 },
    minOrderValueInr: { type: Number, required: true, default: 0, min: 0 },
    maxDiscountInr: { type: Number, min: 1 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Promotion = model<IPromotion>('Promotion', PromotionSchema);
