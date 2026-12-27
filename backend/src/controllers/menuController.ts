import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Request, Response } from 'express';
import sharp from 'sharp';
import { Category } from '../models/Category.js';
import { MenuItem } from '../models/MenuItem.js';
import { RestaurantSettings } from '../models/RestaurantSettings.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { recordAuditLog } from '../services/auditService.js';
import { categorySchema, menuItemSchema } from '../validators/schemas.js';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export async function getPublicSettings(_req: Request, res: Response): Promise<void> {
  const existing = await RestaurantSettings.findOne().lean();
  if (existing) {
    res.json({ success: true, data: existing });
    return;
  }
  const created = await RestaurantSettings.create({});
  res.json({ success: true, data: created });
}

export async function listCategories(req: Request, res: Response): Promise<void> {
  const includeInactive = req.query.includeInactive === 'true';
  const filter = includeInactive ? {} : { isActive: true };
  const categories = await Category.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
  res.json({ success: true, data: categories });
}

export async function createCategory(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = categorySchema.parse(req.body);
  const slug = slugify(parsed.name);
  const category = await Category.create({
    ...parsed,
    slug,
  });

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'CATEGORY_CREATED',
    resourceType: 'Category',
    resourceId: category._id.toString(),
    details: { name: category.name },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: category });
}

export async function updateCategory(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = categorySchema.partial().parse(req.body);
  const updateData: Record<string, unknown> = { ...parsed };
  if (parsed.name) {
    updateData.slug = slugify(parsed.name);
  }
  const category = await Category.findByIdAndUpdate(req.params.id, updateData, {
    new: true,
    runValidators: true,
  });
  if (!category) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }
  if (parsed.name) {
    await MenuItem.updateMany({ categoryId: category._id }, { categoryName: category.name });
  }
  res.json({ success: true, data: category });
}

export async function deleteCategory(req: AuthenticatedRequest, res: Response): Promise<void> {
  const count = await MenuItem.countDocuments({ categoryId: req.params.id });
  if (count > 0) {
    throw new AppError(
      'Cannot delete a category that still contains menu items',
      409,
      'CATEGORY_IN_USE'
    );
  }
  const deleted = await Category.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }
  res.json({ success: true, message: 'Category deleted' });
}

export async function listMenuItems(req: Request, res: Response): Promise<void> {
  const {
    category,
    search,
    dietary,
    maxPrice,
    minPrice,
    spiceLevel,
    availableOnly,
    chefOnly,
    sort,
  } = req.query;

  const filter: Record<string, unknown> = {};

  if (category && typeof category === 'string' && category !== 'all') {
    if (/^[0-9a-fA-F]{24}$/.test(category)) {
      filter.categoryId = category;
    } else {
      const catDoc = await Category.findOne({ slug: category.toLowerCase() }).lean();
      if (catDoc) {
        filter.categoryId = catDoc._id;
      } else {
        filter.categoryName = new RegExp(`^${category}$`, 'i');
      }
    }
  }

  if (dietary === 'veg') filter.isVeg = true;
  if (dietary === 'non-veg') filter.isVeg = false;
  if (availableOnly === 'true') filter.isAvailable = true;
  if (chefOnly === 'true') filter.isChefRecommended = true;
  if (spiceLevel && typeof spiceLevel === 'string' && spiceLevel !== 'all') {
    filter.spiceLevel = spiceLevel;
  }

  if (minPrice || maxPrice) {
    const priceRange: Record<string, number> = {};
    if (minPrice && !Number.isNaN(Number(minPrice))) priceRange.$gte = Number(minPrice);
    if (maxPrice && !Number.isNaN(Number(maxPrice))) priceRange.$lte = Number(maxPrice);
    if (Object.keys(priceRange).length > 0) filter.price = priceRange;
  }

  if (search && typeof search === 'string' && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { ingredients: regex }, { categoryName: regex }];
  }

  let sortStage: Record<string, 1 | -1> = { isChefRecommended: -1, orderCount: -1, name: 1 };
  if (sort === 'price_asc') sortStage = { price: 1 };
  if (sort === 'price_desc') sortStage = { price: -1 };
  if (sort === 'rating') sortStage = { averageRating: -1, ratingCount: -1 };
  if (sort === 'popular') sortStage = { orderCount: -1, averageRating: -1 };

  const items = await MenuItem.find(filter).sort(sortStage).lean();
  res.json({ success: true, data: items });
}

export async function getMenuItemBySlugOrId(req: Request, res: Response): Promise<void> {
  const raw = req.params.idOrSlug;
  const idOrSlug = Array.isArray(raw) ? raw[0] : raw;
  const query = /^[0-9a-fA-F]{24}$/.test(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug };
  const item = await MenuItem.findOne(query).lean();
  if (!item) {
    throw new AppError('Menu item not found', 404, 'MENU_ITEM_NOT_FOUND');
  }
  res.json({ success: true, data: item });
}

export async function createMenuItem(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = menuItemSchema.parse(req.body);
  const category = await Category.findById(parsed.categoryId).lean();
  if (!category) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }

  const baseSlug = slugify(parsed.name);
  const existing = await MenuItem.findOne({ slug: baseSlug }).lean();
  const slug = existing ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const item = await MenuItem.create({
    ...parsed,
    slug,
    categoryName: category.name,
  });

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'MENU_ITEM_CREATED',
    resourceType: 'MenuItem',
    resourceId: item._id.toString(),
    details: { name: item.name, price: item.price },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: item });
}

export async function updateMenuItem(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = menuItemSchema.partial().parse(req.body);
  const updateData: Record<string, unknown> = { ...parsed };

  if (parsed.categoryId) {
    const category = await Category.findById(parsed.categoryId).lean();
    if (!category) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }
    updateData.categoryName = category.name;
  }

  const item = await MenuItem.findByIdAndUpdate(req.params.id, updateData, {
    new: true,
    runValidators: true,
  });
  if (!item) {
    throw new AppError('Menu item not found', 404, 'MENU_ITEM_NOT_FOUND');
  }

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'MENU_ITEM_UPDATED',
    resourceType: 'MenuItem',
    resourceId: item._id.toString(),
    details: updateData,
    ipAddress: req.ip,
  });

  res.json({ success: true, data: item });
}

export async function deleteMenuItem(req: AuthenticatedRequest, res: Response): Promise<void> {
  const deleted = await MenuItem.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('Menu item not found', 404, 'MENU_ITEM_NOT_FOUND');
  }

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'MENU_ITEM_DELETED',
    resourceType: 'MenuItem',
    resourceId: deleted._id.toString(),
    details: { name: deleted.name },
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Menu item deleted' });
}

function hasValidImageMagicBytes(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}

export async function uploadDishImage(req: AuthenticatedRequest, res: Response): Promise<void> {
  const buf = req.body;
  if (!Buffer.isBuffer(buf) || buf.length === 0) {
    throw new AppError('No image binary uploaded', 400, 'EMPTY_UPLOAD');
  }
  if (buf.length > 5 * 1024 * 1024) {
    throw new AppError('Image exceeds 5 MB upload limit', 413, 'FILE_TOO_LARGE');
  }
  if (!hasValidImageMagicBytes(buf)) {
    throw new AppError(
      'Invalid image format. Only JPEG, PNG, and WebP images are permitted.',
      400,
      'INVALID_IMAGE_TYPE'
    );
  }

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const uploadDir = path.resolve(__dirname, '../../uploads/dishes');
  await fs.mkdir(uploadDir, { recursive: true });

  const fileName = `dish-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.webp`;
  const outPath = path.join(uploadDir, fileName);

  await sharp(buf)
    .resize({ width: 960, height: 720, fit: 'cover', position: 'centre' })
    .webp({ quality: 82 })
    .toFile(outPath);

  const imageUrl = `/uploads/dishes/${fileName}`;

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'DISH_IMAGE_UPLOADED',
    resourceType: 'MenuItem',
    resourceId: fileName,
    details: { imageUrl, bytes: buf.length },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: { imageUrl } });
}
