import mongoose, { Schema, type Document } from 'mongoose';

export type SpiceLevel = 'none' | 'mild' | 'medium' | 'hot' | 'extra_hot';

export interface IAddOnOption {
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface ICustomizationOptionItem {
  name: string;
  priceDelta: number;
}

export interface ICustomizationGroup {
  groupName: string;
  required: boolean;
  options: ICustomizationOptionItem[];
}

export interface IMenuItem extends Document {
  name: string;
  slug: string;
  categoryId: mongoose.Types.ObjectId;
  categoryName: string;
  description: string;
  price: number;
  imageUrl: string;
  imageAlt: string;
  isVeg: boolean;
  spiceLevel: SpiceLevel;
  portionSize: string;
  ingredients: string[];
  allergens: string[];
  customizationOptions: ICustomizationGroup[];
  addOns: IAddOnOption[];
  prepTimeMinutes: number;
  trackInventory: boolean;
  stockCount: number | null;
  isAvailable: boolean;
  isChefRecommended: boolean;
  isSampleData: boolean;
  tags: string[];
  averageRating: number;
  ratingCount: number;
  orderCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const addOnSchema = new Schema<IAddOnOption>(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    isAvailable: { type: Boolean, default: true },
  },
  { _id: false }
);

const customizationGroupSchema = new Schema<ICustomizationGroup>(
  {
    groupName: { type: String, required: true, trim: true },
    required: { type: Boolean, default: false },
    options: {
      type: [
        {
          name: { type: String, required: true, trim: true },
          priceDelta: { type: Number, required: true, default: 0 },
        },
      ],
      default: [],
    },
  },
  { _id: false }
);

const menuItemSchema = new Schema<IMenuItem>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    categoryName: { type: String, required: true, trim: true, index: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 1 },
    imageUrl: { type: String, required: true, trim: true },
    imageAlt: { type: String, required: true, trim: true },
    isVeg: { type: Boolean, required: true, default: true, index: true },
    spiceLevel: {
      type: String,
      enum: ['none', 'mild', 'medium', 'hot', 'extra_hot'],
      default: 'medium',
    },
    portionSize: { type: String, trim: true, default: 'Standard Portion' },
    ingredients: { type: [String], default: [] },
    allergens: { type: [String], default: [] },
    customizationOptions: { type: [customizationGroupSchema], default: [] },
    addOns: { type: [addOnSchema], default: [] },
    prepTimeMinutes: { type: Number, min: 1, max: 120, default: 15 },
    trackInventory: { type: Boolean, default: false },
    stockCount: { type: Number, min: 0, default: null },
    isAvailable: { type: Boolean, default: true, index: true },
    isChefRecommended: { type: Boolean, default: false, index: true },
    isSampleData: { type: Boolean, default: false },
    tags: { type: [String], default: [] },
    averageRating: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, default: 0 },
    orderCount: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true }
);

menuItemSchema.index({ name: 'text', description: 'text', ingredients: 'text', tags: 'text' });
menuItemSchema.index({ categoryId: 1, isAvailable: 1, price: 1 });

export const MenuItem = mongoose.model<IMenuItem>('MenuItem', menuItemSchema);
