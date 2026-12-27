import mongoose, { Schema, type Document } from 'mongoose';

export interface IReview extends Document {
  orderId: mongoose.Types.ObjectId;
  menuItemId?: mongoose.Types.ObjectId | null;
  tableNumber: number;
  reviewerName: string;
  foodRating: number;
  restaurantRating: number;
  serviceRating: number;
  comment: string;
  isVerifiedOrder: boolean;
  isApproved: boolean;
  isModeratedHidden: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    menuItemId: { type: Schema.Types.ObjectId, ref: 'MenuItem', default: null, index: true },
    tableNumber: { type: Number, required: true, min: 1 },
    reviewerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    foodRating: { type: Number, required: true, min: 1, max: 5 },
    restaurantRating: { type: Number, required: true, min: 1, max: 5 },
    serviceRating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, minlength: 5, maxlength: 1000 },
    isVerifiedOrder: { type: Boolean, default: true },
    isApproved: { type: Boolean, default: true, index: true },
    isModeratedHidden: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

reviewSchema.index({ orderId: 1, menuItemId: 1 }, { unique: true });

export const Review = mongoose.model<IReview>('Review', reviewSchema);
