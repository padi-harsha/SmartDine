import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Coupon } from '../models/Coupon.js';
import { MenuItem } from '../models/MenuItem.js';
import { Offer } from '../models/Offer.js';
import { Order } from '../models/Order.js';
import { Review } from '../models/Review.js';
import { recordAuditLog } from '../services/auditService.js';
import { couponSchema, offerSchema, reviewSchema } from '../validators/schemas.js';

export async function listPublicReviews(req: Request, res: Response): Promise<void> {
  const menuItemId = req.query.menuItemId as string | undefined;
  const filter: Record<string, unknown> = { isApproved: true, isModeratedHidden: false };
  if (menuItemId) filter.menuItemId = menuItemId;

  const reviews = await Review.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  const avgRestaurant =
    reviews.length > 0
      ? Math.round(
          (reviews.reduce((s, r) => s + r.restaurantRating, 0) / reviews.length) * 10
        ) / 10
      : 0;
  const avgService =
    reviews.length > 0
      ? Math.round((reviews.reduce((s, r) => s + r.serviceRating, 0) / reviews.length) * 10) / 10
      : 0;

  res.json({
    success: true,
    data: {
      reviews,
      summary: {
        totalReviews: reviews.length,
        averageRestaurantRating: avgRestaurant,
        averageServiceRating: avgService,
      },
    },
  });
}

export async function submitReview(req: Request, res: Response): Promise<void> {
  const parsed = reviewSchema.parse(req.body);

  const order = await Order.findOne({
    _id: parsed.orderId,
    orderAccessToken: parsed.orderAccessToken,
  }).lean();

  if (!order) {
    throw new AppError('Verified order not found or unauthorized', 404, 'ORDER_NOT_FOUND');
  }

  if (order.status !== 'Completed') {
    throw new AppError(
      'Reviews can only be submitted after your order is completed',
      403,
      'ORDER_NOT_COMPLETED'
    );
  }

  if (parsed.menuItemId) {
    const orderedItem = order.items.some(
      (i) => i.menuItemId.toString() === parsed.menuItemId
    );
    if (!orderedItem) {
      throw new AppError(
        'You can only rate dishes included in this completed order',
        403,
        'DISH_NOT_IN_ORDER'
      );
    }
  }

  const existing = await Review.findOne({
    orderId: order._id,
    menuItemId: parsed.menuItemId || null,
  }).lean();

  if (existing) {
    throw new AppError(
      'A review has already been submitted for this order',
      409,
      'DUPLICATE_REVIEW'
    );
  }

  const review = await Review.create({
    orderId: order._id,
    menuItemId: parsed.menuItemId || null,
    tableNumber: order.tableNumber,
    reviewerName: parsed.reviewerName,
    foodRating: parsed.foodRating,
    restaurantRating: parsed.restaurantRating,
    serviceRating: parsed.serviceRating,
    comment: parsed.comment,
    isVerifiedOrder: true,
    isApproved: true,
    isModeratedHidden: false,
  });

  if (parsed.menuItemId) {
    const itemReviews = await Review.find({
      menuItemId: parsed.menuItemId,
      isApproved: true,
      isModeratedHidden: false,
    }).lean();
    const count = itemReviews.length;
    const avg =
      count > 0
        ? Math.round((itemReviews.reduce((s, r) => s + r.foodRating, 0) / count) * 10) / 10
        : 0;
    await MenuItem.findByIdAndUpdate(parsed.menuItemId, {
      averageRating: avg,
      ratingCount: count,
    });
  }

  res.status(201).json({ success: true, data: review });
}

export async function listAllReviewsAdmin(_req: Request, res: Response): Promise<void> {
  const reviews = await Review.find()
    .populate('menuItemId', 'name slug')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: reviews });
}

export async function moderateReview(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { isApproved, isModeratedHidden } = req.body as {
    isApproved?: boolean;
    isModeratedHidden?: boolean;
  };
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    {
      ...(typeof isApproved === 'boolean' ? { isApproved } : {}),
      ...(typeof isModeratedHidden === 'boolean' ? { isModeratedHidden } : {}),
    },
    { new: true }
  );
  if (!review) {
    throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND');
  }

  if (review.menuItemId) {
    const itemReviews = await Review.find({
      menuItemId: review.menuItemId,
      isApproved: true,
      isModeratedHidden: false,
    }).lean();
    const count = itemReviews.length;
    const avg =
      count > 0
        ? Math.round((itemReviews.reduce((s, r) => s + r.foodRating, 0) / count) * 10) / 10
        : 0;
    await MenuItem.findByIdAndUpdate(review.menuItemId, {
      averageRating: avg,
      ratingCount: count,
    });
  }

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'REVIEW_MODERATED',
    resourceType: 'Review',
    resourceId: review._id.toString(),
    details: { isApproved: review.isApproved, isModeratedHidden: review.isModeratedHidden },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: review });
}

export async function listPublicOffers(_req: Request, res: Response): Promise<void> {
  const now = new Date();
  const offers = await Offer.find({
    isActive: true,
    startsAt: { $lte: now },
    expiresAt: { $gte: now },
  })
    .populate('eligibleItemIds', 'name slug price imageUrl')
    .populate('eligibleCategoryIds', 'name slug')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: offers });
}

export async function listAllOffersAdmin(_req: Request, res: Response): Promise<void> {
  const offers = await Offer.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: offers });
}

export async function createOffer(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = offerSchema.parse(req.body);
  if (parsed.expiresAt <= parsed.startsAt) {
    throw new AppError('Offer expiry must be after start date', 400, 'INVALID_OFFER_DATES');
  }
  const offer = await Offer.create(parsed);
  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'OFFER_CREATED',
    resourceType: 'Offer',
    resourceId: offer._id.toString(),
    details: { title: offer.title },
    ipAddress: req.ip,
  });
  res.status(201).json({ success: true, data: offer });
}

export async function updateOffer(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = offerSchema.partial().parse(req.body);
  const offer = await Offer.findByIdAndUpdate(req.params.id, parsed, {
    new: true,
    runValidators: true,
  });
  if (!offer) {
    throw new AppError('Offer not found', 404, 'OFFER_NOT_FOUND');
  }
  res.json({ success: true, data: offer });
}

export async function deleteOffer(req: AuthenticatedRequest, res: Response): Promise<void> {
  const deleted = await Offer.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('Offer not found', 404, 'OFFER_NOT_FOUND');
  }
  res.json({ success: true, message: 'Offer deleted' });
}

export async function listCouponsAdmin(_req: Request, res: Response): Promise<void> {
  const coupons = await Coupon.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: coupons });
}

export async function createCoupon(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = couponSchema.parse(req.body);
  if (parsed.expiresAt <= parsed.startsAt) {
    throw new AppError('Coupon expiry must be after start date', 400, 'INVALID_COUPON_DATES');
  }
  const coupon = await Coupon.create(parsed);
  res.status(201).json({ success: true, data: coupon });
}

export async function updateCoupon(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = couponSchema.partial().parse(req.body);
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, parsed, {
    new: true,
    runValidators: true,
  });
  if (!coupon) {
    throw new AppError('Coupon not found', 404, 'COUPON_NOT_FOUND');
  }
  res.json({ success: true, data: coupon });
}

export async function deleteCoupon(req: AuthenticatedRequest, res: Response): Promise<void> {
  const deleted = await Coupon.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('Coupon not found', 404, 'COUPON_NOT_FOUND');
  }
  res.json({ success: true, message: 'Coupon deleted' });
}
