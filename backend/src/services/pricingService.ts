import { Coupon } from '../models/Coupon.js';
import { MenuItem } from '../models/MenuItem.js';
import { Offer } from '../models/Offer.js';
import { RestaurantSettings } from '../models/RestaurantSettings.js';
import { AppError } from '../middleware/errorHandler.js';

export interface PricedOrderItemInput {
  menuItemId: string;
  quantity: number;
  selectedAddOns?: string[];
  selectedCustomizations?: Array<{ groupName: string; optionName: string }>;
  specialInstructions?: string;
}

export interface PricedOrderBreakdown {
  items: Array<{
    menuItemId: string;
    categoryId: string;
    name: string;
    imageUrl: string;
    quantity: number;
    unitPrice: number;
    addOns: Array<{ name: string; price: number }>;
    customizations: Array<{ groupName: string; optionName: string; priceDelta: number }>;
    addOnTotal: number;
    lineTotal: number;
    specialInstructions: string;
  }>;
  subtotal: number;
  offerDiscount: number;
  appliedOfferId: string | null;
  appliedOfferTitle: string;
  couponCode: string | null;
  couponDiscount: number;
  taxRatePercent: number;
  taxAmount: number;
  serviceChargePercent: number;
  serviceCharge: number;
  totalAmount: number;
}

function roundCurrency(val: number): number {
  return Math.round(val * 100) / 100;
}

export async function calculateServerOrderTotals(
  rawItems: PricedOrderItemInput[],
  couponCodeInput?: string
): Promise<PricedOrderBreakdown> {
  if (!rawItems.length) {
    throw new AppError('At least one menu item is required', 400, 'EMPTY_CART');
  }

  const ids = rawItems.map((i) => i.menuItemId);
  const dbItems = await MenuItem.find({ _id: { $in: ids } }).lean();
  const itemMap = new Map(dbItems.map((item) => [item._id.toString(), item]));

  const resolvedItems: PricedOrderBreakdown['items'] = [];
  let subtotal = 0;

  for (const input of rawItems) {
    const dbItem = itemMap.get(input.menuItemId);
    if (!dbItem) {
      throw new AppError(`Menu item not found: ${input.menuItemId}`, 404, 'MENU_ITEM_NOT_FOUND');
    }
    if (!dbItem.isAvailable) {
      throw new AppError(`"${dbItem.name}" is currently unavailable`, 409, 'ITEM_UNAVAILABLE');
    }
    if (dbItem.trackInventory && dbItem.stockCount != null && dbItem.stockCount < input.quantity) {
      throw new AppError(
        `Only ${dbItem.stockCount} portion(s) of "${dbItem.name}" remain in stock`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }

    const selectedAddOnNames = new Set((input.selectedAddOns || []).map((a) => a.trim()));
    const validAddOns: Array<{ name: string; price: number }> = [];
    let addOnTotalPerUnit = 0;

    for (const addOnName of selectedAddOnNames) {
      const matched = dbItem.addOns.find(
        (opt) => opt.name.toLowerCase() === addOnName.toLowerCase() && opt.isAvailable
      );
      if (!matched) {
        throw new AppError(
          `Add-on "${addOnName}" is not available for "${dbItem.name}"`,
          400,
          'INVALID_ADDON'
        );
      }
      validAddOns.push({ name: matched.name, price: matched.price });
      addOnTotalPerUnit += matched.price;
    }

    const validCustomizations: Array<{
      groupName: string;
      optionName: string;
      priceDelta: number;
    }> = [];
    const customInputMap = new Map(
      (input.selectedCustomizations || []).map((c) => [
        c.groupName.trim().toLowerCase(),
        c.optionName.trim(),
      ])
    );

    for (const group of dbItem.customizationOptions || []) {
      const chosenOptionName = customInputMap.get(group.groupName.trim().toLowerCase());
      if (!chosenOptionName) {
        if (group.required && group.options.length > 0) {
          const fallbackOpt = group.options[0];
          validCustomizations.push({
            groupName: group.groupName,
            optionName: fallbackOpt.name,
            priceDelta: fallbackOpt.priceDelta,
          });
          addOnTotalPerUnit += fallbackOpt.priceDelta;
        }
        continue;
      }

      const matchedOpt = group.options.find(
        (o) => o.name.toLowerCase() === chosenOptionName.toLowerCase()
      );
      if (!matchedOpt) {
        throw new AppError(
          `Customization option "${chosenOptionName}" is invalid for "${group.groupName}"`,
          400,
          'INVALID_CUSTOMIZATION'
        );
      }
      validCustomizations.push({
        groupName: group.groupName,
        optionName: matchedOpt.name,
        priceDelta: matchedOpt.priceDelta,
      });
      addOnTotalPerUnit += matchedOpt.priceDelta;
    }

    const unitPlusAddOns = Math.max(1, dbItem.price + addOnTotalPerUnit);
    const lineTotal = roundCurrency(unitPlusAddOns * input.quantity);
    subtotal = roundCurrency(subtotal + lineTotal);

    resolvedItems.push({
      menuItemId: dbItem._id.toString(),
      categoryId: dbItem.categoryId.toString(),
      name: dbItem.name,
      imageUrl: dbItem.imageUrl,
      quantity: input.quantity,
      unitPrice: dbItem.price,
      addOns: validAddOns,
      customizations: validCustomizations,
      addOnTotal: roundCurrency(addOnTotalPerUnit),
      lineTotal,
      specialInstructions: (input.specialInstructions || '').trim(),
    });
  }

  const now = new Date();
  const activeOffers = await Offer.find({
    isActive: true,
    startsAt: { $lte: now },
    expiresAt: { $gte: now },
    minOrderAmount: { $lte: subtotal },
  }).lean();

  let bestOfferDiscount = 0;
  let appliedOfferId: string | null = null;
  let appliedOfferTitle = '';

  for (const offer of activeOffers) {
    const hasScope =
      (offer.eligibleItemIds?.length || 0) > 0 || (offer.eligibleCategoryIds?.length || 0) > 0;

    let eligibleBase = subtotal;
    if (hasScope) {
      const itemSet = new Set((offer.eligibleItemIds || []).map((id) => id.toString()));
      const catSet = new Set((offer.eligibleCategoryIds || []).map((id) => id.toString()));
      eligibleBase = resolvedItems
        .filter((it) => itemSet.has(it.menuItemId) || catSet.has(it.categoryId))
        .reduce((acc, it) => acc + it.lineTotal, 0);
    }

    if (eligibleBase <= 0) continue;

    let discount =
      offer.discountType === 'percentage'
        ? (eligibleBase * offer.discountValue) / 100
        : Math.min(offer.discountValue, eligibleBase);

    if (offer.maxDiscountAmount != null && offer.maxDiscountAmount > 0) {
      discount = Math.min(discount, offer.maxDiscountAmount);
    }
    discount = roundCurrency(Math.min(discount, subtotal));

    if (discount > bestOfferDiscount) {
      bestOfferDiscount = discount;
      appliedOfferId = offer._id.toString();
      appliedOfferTitle = offer.title;
    }
  }

  let couponCode: string | null = null;
  let couponDiscount = 0;
  const afterOffer = roundCurrency(Math.max(0, subtotal - bestOfferDiscount));

  if (couponCodeInput && couponCodeInput.trim()) {
    const normalized = couponCodeInput.trim().toUpperCase();
    const coupon = await Coupon.findOne({ code: normalized }).lean();
    if (!coupon || !coupon.isActive) {
      throw new AppError('Invalid or inactive coupon code', 400, 'INVALID_COUPON');
    }
    if (coupon.startsAt > now || coupon.expiresAt < now) {
      throw new AppError('This coupon has expired or is not active yet', 400, 'COUPON_EXPIRED');
    }
    if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
      throw new AppError('Coupon usage limit has been reached', 400, 'COUPON_LIMIT_REACHED');
    }
    if (subtotal < coupon.minOrderAmount) {
      throw new AppError(
        `Minimum order of ${coupon.minOrderAmount} required for coupon ${coupon.code}`,
        400,
        'COUPON_MIN_ORDER'
      );
    }

    let rawDiscount =
      coupon.discountType === 'percentage'
        ? (afterOffer * coupon.discountValue) / 100
        : Math.min(coupon.discountValue, afterOffer);

    if (coupon.maxDiscountAmount != null && coupon.maxDiscountAmount > 0) {
      rawDiscount = Math.min(rawDiscount, coupon.maxDiscountAmount);
    }

    couponDiscount = roundCurrency(Math.min(rawDiscount, afterOffer));
    couponCode = coupon.code;
  }

  const settings = await RestaurantSettings.findOne().lean();
  const taxRatePercent = settings?.taxRatePercent ?? 5;
  const serviceChargePercent = settings?.serviceChargePercent ?? 0;

  const taxableAmount = roundCurrency(Math.max(0, subtotal - bestOfferDiscount - couponDiscount));
  const taxAmount = roundCurrency((taxableAmount * taxRatePercent) / 100);
  const serviceCharge = roundCurrency((taxableAmount * serviceChargePercent) / 100);
  const totalAmount = roundCurrency(taxableAmount + taxAmount + serviceCharge);

  return {
    items: resolvedItems,
    subtotal,
    offerDiscount: bestOfferDiscount,
    appliedOfferId,
    appliedOfferTitle,
    couponCode,
    couponDiscount,
    taxRatePercent,
    taxAmount,
    serviceChargePercent,
    serviceCharge,
    totalAmount,
  };
}
