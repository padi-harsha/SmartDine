import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Category } from '../models/Category.js';
import { Coupon } from '../models/Coupon.js';
import { MenuItem } from '../models/MenuItem.js';
import { Offer } from '../models/Offer.js';
import { RestaurantSettings } from '../models/RestaurantSettings.js';
import { Table } from '../models/Table.js';
import { User } from '../models/User.js';
import { SEED_CATEGORIES_V2, SEED_ITEMS_PART_1 } from './catalogItemsPart1.js';
import { SEED_ITEMS_PART_2 } from './catalogItemsPart2.js';


type Customization = { groupName: string; required: boolean; options: Array<{ name: string; priceDelta: number }> };
type AddOn = { name: string; price: number; isAvailable: boolean };

const SAVOURY = new Set([
  'veg-starters',
  'non-veg-starters',
  'veg-main-course',
  'non-veg-main-course',
  'biryani-and-rice',
  'chinese-and-indo-chinese',
]);

/** Sample defaults used only to fill empty customization/add-on lists. Prices are sample values pending owner approval. */
function defaultCustomizations(categorySlug: string): Customization[] {
  const group = (groupName: string, names: string[]): Customization[] => [
    { groupName, required: false, options: names.map((name) => ({ name, priceDelta: 0 })) },
  ];
  if (SAVOURY.has(categorySlug)) return group('Spice Preference', ['Mild', 'Medium', 'Hot']);
  if (categorySlug === 'indian-breads') return group('Butter', ['Regular', 'Light', 'None']);
  if (categorySlug === 'desserts') return group('Sweetness', ['Regular', 'Less sweet']);
  if (categorySlug === 'beverages') return group('Sugar', ['Regular', 'Less sugar', 'No sugar']);
  return [];
}

function defaultAddOns(categorySlug: string): AddOn[] {
  const one = (name: string, price: number): AddOn[] => [{ name, price, isAvailable: true }];
  if (categorySlug === 'indian-breads') return one('Extra Butter', 15);
  if (categorySlug === 'chinese-and-indo-chinese') return one('Extra Sauce on the Side', 25);
  if (categorySlug === 'desserts') return one('Scoop of Vanilla Ice Cream', 50);
  if (categorySlug === 'beverages') return one('Large Glass Upgrade', 40);
  return [];
}

export const SEED_CATEGORIES = SEED_CATEGORIES_V2;
export const SEED_MENU_ITEMS = [...SEED_ITEMS_PART_1, ...SEED_ITEMS_PART_2];

export async function seedIfEmpty(): Promise<void> {
  const existingCount = await MenuItem.countDocuments();
  if (existingCount > 0) {
    return;
  }
  await runDevelopmentSeed();
}

/**
 * Idempotent development seed:
 * - Inserts missing categories, menu items, tables, offers, coupons, and settings by unique slug/code/number.
 * - Never overwrites existing restaurant records, edited prices, or user-created data.
 */
export async function runDevelopmentSeed(): Promise<{
  categoriesCreated: number;
  itemsCreated: number;
  itemsBackfilled: number;
  tablesCreated: number;
}> {
  let settings = await RestaurantSettings.findOne();
  if (!settings) {
    settings = await RestaurantSettings.create({
      restaurantName: 'SmartDine Kitchen & Table',
      tagline: 'Handcrafted Indian cuisine, served seamlessly from our kitchen to your table.',
      description:
        'An editorial Indian dining room blending slow-simmered regional gravies, charcoal tandoor classics, and direct QR table ordering.',
      address: 'Sample Location - Configure restaurant address in Admin Settings',
      phone: 'Sample Phone - Configure restaurant phone in Admin Settings',
      email: 'hello@smartdine.local',
      openingHours: '11:30 AM – 11:00 PM Daily',
      currency: 'INR',
      currencySymbol: '₹',
      taxRatePercent: 5,
      serviceChargePercent: 0,
      kitchenSoundEnabled: true,
      allowCashPayments: true,
      sampleMenuNoticeEnabled: true,
    });
  }

  const categoryBySlug = new Map<string, string>();
  let categoriesCreated = 0;

  for (const cat of SEED_CATEGORIES) {
    const existing = await Category.findOne({ slug: cat.slug });
    if (existing) {
      categoryBySlug.set(cat.slug, existing._id.toString());
    } else {
      const created = await Category.create({ ...cat, isActive: true });
      categoryBySlug.set(cat.slug, created._id.toString());
      categoriesCreated += 1;
    }
  }

  let itemsCreated = 0;
  for (const item of SEED_MENU_ITEMS) {
    const existing = await MenuItem.findOne({ slug: item.slug });
    if (!existing) {
      const categoryId = categoryBySlug.get(item.categorySlug);
      const categoryDoc = SEED_CATEGORIES.find((c) => c.slug === item.categorySlug);
      if (!categoryId || !categoryDoc) continue;
      await MenuItem.create({
        name: item.name,
        slug: item.slug,
        categoryId,
        categoryName: categoryDoc.name,
        description: item.description,
        price: item.price,
        imageUrl: item.imageUrl,
        imageAlt: item.imageAlt,
        isVeg: item.isVeg,
        spiceLevel: item.spiceLevel,
        portionSize: item.portionSize,
        ingredients: item.ingredients,
        allergens: item.allergens,
        customizationOptions: item.customizationOptions?.length
          ? item.customizationOptions
          : defaultCustomizations(item.categorySlug),
        addOns: item.addOns?.length ? item.addOns : defaultAddOns(item.categorySlug),
        prepTimeMinutes: item.prepTimeMinutes,
        trackInventory: false,
        stockCount: null,
        isAvailable: true,
        isChefRecommended: item.isChefRecommended,
        isSampleData: true,
        tags: item.tags,
      });
      itemsCreated += 1;
    }
  }

  // Gap-fill for databases seeded by an earlier version: only sample dishes, only empty lists.
  let itemsBackfilled = 0;
  for (const item of SEED_MENU_ITEMS) {
    const doc = await MenuItem.findOne({ slug: item.slug, isSampleData: true });
    if (!doc) continue;
    const patch: Record<string, unknown> = {};
    if (!doc.customizationOptions?.length) {
      const c = defaultCustomizations(item.categorySlug);
      if (c.length) patch.customizationOptions = c;
    }
    if (!doc.addOns?.length) {
      const a = defaultAddOns(item.categorySlug);
      if (a.length) patch.addOns = a;
    }
    if (Object.keys(patch).length) {
      await MenuItem.updateOne({ _id: doc._id }, { $set: patch });
      itemsBackfilled += 1;
    }
  }

  let tablesCreated = 0;
  for (let num = 1; num <= 8; num += 1) {
    const existing = await Table.findOne({ tableNumber: num });
    if (!existing) {
      await Table.create({
        tableNumber: num,
        label: `Table ${num}`,
        capacity: num <= 4 ? 4 : 6,
        zone: num <= 4 ? 'Main Dining' : num <= 6 ? 'Courtyard' : 'Chef Lounge',
        qrToken: crypto.randomBytes(16).toString('hex'),
        isActive: true,
        status: 'available',
      });
      tablesCreated += 1;
    }
  }

  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const offerCount = await Offer.countDocuments();
  if (offerCount === 0) {
    await Offer.create([
      {
        title: 'Midday Dining Privilege - 10% Off',
        description: 'Enjoy 10% off on table orders of ₹750 or more.',
        discountType: 'percentage',
        discountValue: 10,
        minOrderAmount: 750,
        maxDiscountAmount: 250,
        startsAt: now,
        expiresAt: nextMonth,
        isActive: true,
      },
      {
        title: 'Chef Tasting Bonus - ₹100 Off',
        description: 'Save ₹100 on orders above ₹1,200 across all courses.',
        discountType: 'fixed',
        discountValue: 100,
        minOrderAmount: 1200,
        startsAt: now,
        expiresAt: nextMonth,
        isActive: true,
      },
    ]);
  }

  const couponCount = await Coupon.countDocuments();
  if (couponCount === 0) {
    await Coupon.create([
      {
        code: 'WELCOME10',
        description: '10% off your dining order above ₹500 (max ₹150)',
        discountType: 'percentage',
        discountValue: 10,
        minOrderAmount: 500,
        maxDiscountAmount: 150,
        usageLimit: 500,
        startsAt: now,
        expiresAt: nextMonth,
        isActive: true,
      },
      {
        code: 'FEAST150',
        description: 'Flat ₹150 off on orders above ₹1,100',
        discountType: 'fixed',
        discountValue: 150,
        minOrderAmount: 1100,
        usageLimit: 250,
        startsAt: now,
        expiresAt: nextMonth,
        isActive: true,
      },
    ]);
  }

  if (process.env.SEED_DEV_STAFF === 'true') {
    const devPassword = process.env.SEED_DEV_PASSWORD || crypto.randomBytes(12).toString('hex');
    const devAccounts: Array<{ name: string; email: string; role: 'admin' | 'kitchen' | 'waiter' }> = [
      { name: 'Dev Admin', email: 'admin@smartdine.local', role: 'admin' },
      { name: 'Head Chef', email: 'kitchen@smartdine.local', role: 'kitchen' },
      { name: 'Floor Captain', email: 'waiter@smartdine.local', role: 'waiter' },
    ];
    for (const acc of devAccounts) {
      const exists = await User.findOne({ email: acc.email });
      if (!exists) {
        await User.create({
          name: acc.name,
          email: acc.email,
          role: acc.role,
          passwordHash: await bcrypt.hash(devPassword, 10),
          isActive: true,
        });
      }
    }
  }

  return { categoriesCreated, itemsCreated, itemsBackfilled, tablesCreated };
}
