import mongoose, { Schema, type Document } from 'mongoose';

export interface IOffer extends Document {
  title: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  eligibleItemIds: mongoose.Types.ObjectId[];
  eligibleCategoryIds: mongoose.Types.ObjectId[];
  startsAt: Date;
  expiresAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const offerSchema = new Schema<IOffer>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 400 },
    discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
    discountValue: { type: Number, required: true, min: 1 },
    minOrderAmount: { type: Number, default: 0, min: 0 },
    maxDiscountAmount: { type: Number, default: null, min: 0 },
    eligibleItemIds: [{ type: Schema.Types.ObjectId, ref: 'MenuItem' }],
    eligibleCategoryIds: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
    startsAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true, index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Offer = mongoose.model<IOffer>('Offer', offerSchema);
