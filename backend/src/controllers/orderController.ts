import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Coupon } from '../models/Coupon.js';
import { MenuItem } from '../models/MenuItem.js';
import { Order } from '../models/Order.js';
import { Table } from '../models/Table.js';
import { TableSession } from '../models/TableSession.js';
import { recordAuditLog } from '../services/auditService.js';
import { canTransitionOrderStatus } from '../services/orderStateService.js';
import { calculateServerOrderTotals } from '../services/pricingService.js';
import { getIO } from '../sockets/socketServer.js';
import { createOrderSchema, updateOrderStatusSchema } from '../validators/schemas.js';

function generateOrderNumber(): string {
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `SD-${stamp}-${rand}`;
}

export async function previewOrderTotals(req: Request, res: Response): Promise<void> {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode : undefined;
  const breakdown = await calculateServerOrderTotals(items, couponCode);
  res.json({ success: true, data: breakdown });
}

export async function createOrder(req: Request, res: Response): Promise<void> {
  const parsed = createOrderSchema.parse(req.body);

  if (parsed.idempotencyKey) {
    const existing = await Order.findOne({ idempotencyKey: parsed.idempotencyKey }).lean();
    if (existing) {
      res.status(200).json({ success: true, data: existing, deduplicated: true });
      return;
    }
  }

  const table = await Table.findOne({ qrToken: parsed.tableToken });
  if (!table) {
    throw new AppError('Invalid table QR token. Order cannot be placed.', 404, 'INVALID_TABLE_TOKEN');
  }
  if (!table.isActive) {
    throw new AppError(`Table ${table.tableNumber} is currently inactive.`, 403, 'TABLE_INACTIVE');
  }

  let session = parsed.sessionToken
    ? await TableSession.findOne({
        tableId: table._id,
        sessionToken: parsed.sessionToken,
        status: { $ne: 'closed' },
        expiresAt: { $gt: new Date() },
      })
    : null;

  if (!session) {
    session = await TableSession.findOne({
      tableId: table._id,
      status: { $ne: 'closed' },
      expiresAt: { $gt: new Date() },
    });
  }

  if (!session) {
    session = await TableSession.create({
      tableId: table._id,
      tableNumber: table.tableNumber,
      sessionToken: crypto.randomBytes(24).toString('hex'),
      guestCount: table.capacity,
      status: 'active',
    });
  }

  const pricing = await calculateServerOrderTotals(parsed.items, parsed.couponCode);

  const orderAccessToken = crypto.randomBytes(24).toString('hex');
  const orderNumber = generateOrderNumber();

  let order;
  try {
    order = await Order.create({
    orderNumber,
    idempotencyKey: parsed.idempotencyKey,
    tableId: table._id,
    tableNumber: table.tableNumber,
    sessionId: session._id,
    sessionToken: session.sessionToken,
    orderAccessToken,
    customerName: parsed.customerName,
    customerPhone: parsed.customerPhone,
    items: pricing.items.map((item) => ({
      menuItemId: item.menuItemId,
      name: item.name,
      imageUrl: item.imageUrl,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      addOns: item.addOns,
      customizations: item.customizations,
      addOnTotal: item.addOnTotal,
      lineTotal: item.lineTotal,
      specialInstructions: item.specialInstructions,
    })),
    subtotal: pricing.subtotal,
    offerDiscount: pricing.offerDiscount,
    appliedOfferId: pricing.appliedOfferId,
    appliedOfferTitle: pricing.appliedOfferTitle,
    couponCode: pricing.couponCode || undefined,
    couponDiscount: pricing.couponDiscount,
    taxAmount: pricing.taxAmount,
    serviceCharge: pricing.serviceCharge,
    totalAmount: pricing.totalAmount,
    status: 'Pending',
    statusHistory: [
      {
        status: 'Pending',
        note: 'Order placed from table QR menu',
        actorRole: 'customer',
        timestamp: new Date(),
      },
    ],
    paymentMethod: parsed.paymentMethod,
    paymentStatus: 'pending',
  });
  } catch (err) {
    // Two concurrent submits with the same idempotency key: the unique index rejects the second.
    if (parsed.idempotencyKey && (err as { code?: number }).code === 11000) {
      const existing = await Order.findOne({ idempotencyKey: parsed.idempotencyKey }).lean();
      if (existing) {
        res.status(200).json({ success: true, data: existing, deduplicated: true });
        return;
      }
    }
    throw err;
  }

  if (pricing.couponCode) {
    await Coupon.updateOne({ code: pricing.couponCode }, { $inc: { usedCount: 1 } });
  }

  await Promise.all(
    pricing.items.map(async (it) => {
      const updated = await MenuItem.findByIdAndUpdate(
        it.menuItemId,
        { $inc: { orderCount: it.quantity } },
        { new: true }
      );
      if (updated && updated.trackInventory && updated.stockCount != null) {
        const nextStock = Math.max(0, updated.stockCount - it.quantity);
        updated.stockCount = nextStock;
        if (nextStock === 0) updated.isAvailable = false;
        await updated.save();
      }
    })
  );

  if (table.status === 'available') {
    table.status = 'occupied';
    await table.save();
  }

  const io = getIO();
  io?.to('kitchen').emit('order:new', order);
  io?.to('waiter').emit('order:new', order);
  io?.to('admin').emit('order:new', order);

  res.status(201).json({ success: true, data: order });
}

export async function getGuestOrder(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const accessToken = (req.query.accessToken as string | undefined) || (req.headers['x-order-token'] as string | undefined);

  if (!accessToken) {
    throw new AppError('Order access token is required', 401, 'ORDER_TOKEN_REQUIRED');
  }

  const order = await Order.findOne({ _id: id, orderAccessToken: accessToken }).lean();
  if (!order) {
    throw new AppError('Order not found or unauthorized', 404, 'ORDER_NOT_FOUND');
  }

  res.json({ success: true, data: order });
}

export async function getSessionOrders(req: Request, res: Response): Promise<void> {
  const sessionToken = (req.query.sessionToken as string | undefined)?.trim();
  if (!sessionToken) {
    throw new AppError('Table session token is required', 400, 'SESSION_TOKEN_REQUIRED');
  }
  const orders = await Order.find({ sessionToken }).sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: orders });
}

export async function listStaffOrders(req: Request, res: Response): Promise<void> {
  const { status, scope } = req.query;
  const filter: Record<string, unknown> = {};

  if (scope === 'kitchen') {
    filter.status = { $in: ['Pending', 'Accepted', 'Preparing', 'Ready'] };
  } else if (scope === 'kitchen_history') {
    filter.status = { $in: ['Served', 'Completed', 'Rejected', 'Cancelled'] };
  } else if (status && typeof status === 'string' && status !== 'all') {
    filter.status = status;
  }

  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(200).lean();
  res.json({ success: true, data: orders });
}

export async function updateOrderStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const parsed = updateOrderStatusSchema.parse(req.body);
  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  }

  const check = canTransitionOrderStatus(order.status, parsed.status, req.user.role);
  if (!check.allowed) {
    throw new AppError(check.reason || 'Invalid status transition', 400, 'INVALID_STATUS_TRANSITION');
  }

  if ((parsed.status === 'Rejected' || parsed.status === 'Cancelled') && !parsed.reason.trim()) {
    throw new AppError(
      'Please provide a reason when rejecting or cancelling an order',
      400,
      'REASON_REQUIRED'
    );
  }

  order.status = parsed.status;
  if (parsed.reason) order.statusReason = parsed.reason;
  if (parsed.estimatedPrepMinutes != null) order.estimatedPrepMinutes = parsed.estimatedPrepMinutes;

  const now = new Date();
  if (parsed.status === 'Accepted') order.acceptedAt = now;
  if (parsed.status === 'Ready') order.readyAt = now;
  if (parsed.status === 'Completed') order.completedAt = now;

  order.statusHistory.push({
    status: parsed.status,
    note: parsed.reason || `Status updated to ${parsed.status}`,
    updatedBy: req.user.userId as unknown as typeof order.statusHistory[0]['updatedBy'],
    actorRole: req.user.role,
    timestamp: now,
  });

  await order.save();

  await recordAuditLog({
    actorId: req.user.userId,
    actorEmail: req.user.email,
    actorRole: req.user.role,
    action: 'ORDER_STATUS_UPDATED',
    resourceType: 'Order',
    resourceId: order._id.toString(),
    details: { orderNumber: order.orderNumber, status: order.status, reason: parsed.reason },
    ipAddress: req.ip,
  });

  const io = getIO();
  io?.to(`order:${order._id.toString()}`).emit('order:updated', order);
  io?.to(`table:${order.tableId.toString()}`).emit('order:updated', order);
  io?.to('kitchen').emit('order:updated', order);
  io?.to('waiter').emit('order:updated', order);
  io?.to('admin').emit('order:updated', order);

  res.json({ success: true, data: order });
}
