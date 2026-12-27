import mongoose, { Schema, type Document } from 'mongoose';

export interface IRestaurantSettings extends Document {
  restaurantName: string;
  tagline: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  openingHours: string;
  currency: string;
  currencySymbol: string;
  taxRatePercent: number;
  serviceChargePercent: number;
  kitchenSoundEnabled: boolean;
  allowCashPayments: boolean;
  legalEntityName: string;
  legalNoticePendingOwnerReview: boolean;
  sampleMenuNoticeEnabled: boolean;
  sampleMenuNoticeText: string;
  updatedBy?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const restaurantSettingsSchema = new Schema<IRestaurantSettings>(
  {
    restaurantName: { type: String, required: true, trim: true, default: 'SmartDine Kitchen & Table' },
    tagline: {
      type: String,
      required: true,
      trim: true,
      default: 'Seasonal Indian cuisine, prepared to order from your table.',
    },
    description: {
      type: String,
      required: true,
      trim: true,
      default:
        'A contemporary Indian dining room pairing regional recipes, tandoor craft, and direct table-to-kitchen ordering.',
    },
    address: {
      type: String,
      required: true,
      trim: true,
      default: 'Sample Location - Configure restaurant street address in Admin Settings',
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      default: 'Sample Phone - Configure contact phone in Admin Settings',
    },
    email: {
      type: String,
      required: true,
      trim: true,
      default: 'hello@smartdine.local',
    },
    openingHours: {
      type: String,
      required: true,
      trim: true,
      default: '11:30 AM – 11:00 PM Daily',
    },
    currency: { type: String, required: true, default: 'INR', uppercase: true },
    currencySymbol: { type: String, required: true, default: '₹' },
    taxRatePercent: { type: Number, required: true, min: 0, max: 30, default: 5 },
    serviceChargePercent: { type: Number, required: true, min: 0, max: 20, default: 0 },
    kitchenSoundEnabled: { type: Boolean, default: true },
    allowCashPayments: { type: Boolean, default: true },
    legalEntityName: { type: String, default: 'SmartDine Hospitality (Owner Verification Pending)' },
    legalNoticePendingOwnerReview: { type: Boolean, default: true },
    sampleMenuNoticeEnabled: { type: Boolean, default: true },
    sampleMenuNoticeText: {
      type: String,
      default:
        'Sample catalog active: prices, ingredients, and restaurant details are sample entries pending restaurant owner sign-off in Admin Settings.',
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const RestaurantSettings = mongoose.model<IRestaurantSettings>(
  'RestaurantSettings',
  restaurantSettingsSchema
);
