import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(128),
});

export const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(['admin', 'manager', 'kitchen', 'waiter']),
});

export const updateStaffSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  role: z.enum(['admin', 'manager', 'kitchen', 'waiter']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).optional().default(''),
  displayOrder: z.number().int().min(0).max(999).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const addOnSchema = z.object({
  name: z.string().trim().min(1).max(60),
  price: z.number().min(0).max(5000),
  isAvailable: z.boolean().optional().default(true),
});

export const customizationGroupSchema = z.object({
  groupName: z.string().trim().min(1).max(60),
  required: z.boolean().optional().default(false),
  options: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        priceDelta: z.number().min(-500).max(5000).default(0),
      })
    )
    .default([]),
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(2).max(100),
  categoryId: objectIdSchema,
  description: z.string().trim().min(10).max(600),
  price: z.number().min(1).max(50000),
  imageUrl: z.string().trim().min(1),
  imageAlt: z.string().trim().min(5).max(200),
  isVeg: z.boolean(),
  spiceLevel: z.enum(['none', 'mild', 'medium', 'hot', 'extra_hot']).default('medium'),
  portionSize: z.string().trim().min(2).max(60).default('Standard Portion'),
  ingredients: z.array(z.string().trim().min(1)).default([]),
  allergens: z.array(z.string().trim().min(1)).default([]),
  customizationOptions: z.array(customizationGroupSchema).default([]),
  addOns: z.array(addOnSchema).default([]),
  prepTimeMinutes: z.number().int().min(1).max(120).default(15),
  trackInventory: z.boolean().default(false),
  stockCount: z.number().int().min(0).nullable().optional(),
  isAvailable: z.boolean().default(true),
  isChefRecommended: z.boolean().default(false),
  isSampleData: z.boolean().optional().default(false),
  tags: z.array(z.string().trim().min(1)).default([]),
});

export const tableCreateSchema = z.object({
  tableNumber: z.number().int().min(1).max(999),
  label: z.string().trim().min(1).max(60).optional(),
  capacity: z.number().int().min(1).max(24).default(4),
  zone: z.string().trim().min(1).max(60).default('Main Dining'),
  isActive: z.boolean().default(true),
  assignedWaiterId: objectIdSchema.nullable().optional(),
});

export const tableUpdateSchema = z.object({
  label: z.string().trim().min(1).max(60).optional(),
  capacity: z.number().int().min(1).max(24).optional(),
  zone: z.string().trim().min(1).max(60).optional(),
  isActive: z.boolean().optional(),
  status: z.enum(['available', 'occupied', 'reserved']).optional(),
  assignedWaiterId: objectIdSchema.nullable().optional(),
});

export const tableSelectSchema = z
  .object({
    tableId: objectIdSchema.optional(),
    tableNumber: z.number().int().min(1).max(999).optional(),
    sessionToken: z.string().trim().min(12).optional(),
  })
  .refine((data) => Boolean(data.tableId || data.tableNumber), {
    message: 'Either tableId or tableNumber is required',
  });

export const createOrderSchema = z.object({
  tableToken: z.string().trim().min(12),
  sessionToken: z.string().trim().min(12).optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  customerName: z.string().trim().min(1).max(80).optional().default('Table Guest'),
  customerPhone: z.string().trim().max(20).optional(),
  paymentMethod: z.enum(['razorpay', 'counter_cash', 'counter_upi']).default('counter_cash'),
  couponCode: z.string().trim().max(40).optional(),
  items: z
    .array(
      z.object({
        menuItemId: objectIdSchema,
        quantity: z.number().int().min(1).max(50),
        selectedAddOns: z.array(z.string().trim()).optional().default([]),
        selectedCustomizations: z
          .array(
            z.object({
              groupName: z.string().trim().min(1),
              optionName: z.string().trim().min(1),
            })
          )
          .optional()
          .default([]),
        specialInstructions: z.string().trim().max(300).optional().default(''),
      })
    )
    .min(1)
    .max(50),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    'Pending',
    'Accepted',
    'Preparing',
    'Ready',
    'Served',
    'Completed',
    'Rejected',
    'Cancelled',
  ]),
  reason: z.string().trim().max(300).optional().default(''),
  estimatedPrepMinutes: z.number().int().min(1).max(180).optional(),
});

export const offerSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(400),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().min(1).max(10000),
  minOrderAmount: z.number().min(0).max(50000).default(0),
  maxDiscountAmount: z.number().min(0).max(50000).nullable().optional(),
  eligibleItemIds: z.array(objectIdSchema).default([]),
  eligibleCategoryIds: z.array(objectIdSchema).default([]),
  startsAt: z.coerce.date(),
  expiresAt: z.coerce.date(),
  isActive: z.boolean().default(true),
});

export const couponSchema = z.object({
  code: z.string().trim().min(3).max(32).toUpperCase(),
  description: z.string().trim().min(3).max(240),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().min(1).max(10000),
  minOrderAmount: z.number().min(0).max(50000).default(0),
  maxDiscountAmount: z.number().min(0).max(50000).nullable().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  startsAt: z.coerce.date(),
  expiresAt: z.coerce.date(),
  isActive: z.boolean().default(true),
});

export const reviewSchema = z.object({
  orderId: objectIdSchema,
  orderAccessToken: z.string().trim().min(10),
  menuItemId: objectIdSchema.nullable().optional(),
  reviewerName: z.string().trim().min(2).max(80),
  foodRating: z.number().int().min(1).max(5),
  restaurantRating: z.number().int().min(1).max(5),
  serviceRating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(1000),
});

export const serviceRequestSchema = z.object({
  tableToken: z.string().trim().min(12),
  sessionToken: z.string().trim().min(12).optional(),
  type: z.enum(['waiter_call', 'bill_request', 'water_cutlery']),
  note: z.string().trim().max(240).optional().default(''),
});

export const settingsUpdateSchema = z.object({
  restaurantName: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().min(3).max(240).optional(),
  description: z.string().trim().min(10).max(1000).optional(),
  address: z.string().trim().min(3).max(300).optional(),
  phone: z.string().trim().min(5).max(40).optional(),
  email: z.string().email().optional(),
  openingHours: z.string().trim().min(3).max(120).optional(),
  taxRatePercent: z.number().min(0).max(30).optional(),
  serviceChargePercent: z.number().min(0).max(20).optional(),
  kitchenSoundEnabled: z.boolean().optional(),
  allowCashPayments: z.boolean().optional(),
  legalEntityName: z.string().trim().min(2).max(160).optional(),
  legalNoticePendingOwnerReview: z.boolean().optional(),
  sampleMenuNoticeEnabled: z.boolean().optional(),
  sampleMenuNoticeText: z.string().trim().min(5).max(400).optional(),
});

export const assistantChatSchema = z.object({
  message: z.string().trim().min(1).max(600),
  budgetMax: z.number().min(50).max(50000).optional(),
  dietaryPreference: z.enum(['all', 'veg', 'non-veg']).optional().default('all'),
  spicePreference: z.enum(['any', 'mild', 'medium', 'hot']).optional().default('any'),
});
