import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Order } from '../models/Order.js';
import { Payment } from '../models/Payment.js';
import { RestaurantSettings } from '../models/RestaurantSettings.js';
import { recordAuditLog } from '../services/auditService.js';
import {
  createRazorpayOrder,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/paymentService.js';
import { getIO } from '../sockets/socketServer.js';

function generateReceiptNumber(): string {
  return `RCPT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export async function getPaymentConfig(_req: Request, res: Response): Promise<void> {
  const settings = await RestaurantSettings.findOne().lean();
  res.json({
    success: true,
    data: {
      razorpayConfigured: env.isRazorpayConfigured,
      razorpayKeyId: env.isRazorpayConfigured ? env.RAZORPAY_KEY_ID : null,
      allowCashPayments: settings?.allowCashPayments ?? true,
      currency: settings?.currency || 'INR',
      currencySymbol: settings?.currencySymbol || '₹',
    },
  });
}

export async function initiateRazorpayPayment(req: Request, res: Response): Promise<void> {
  const { orderId, orderAccessToken, idempotencyKey } = req.body as {
    orderId?: string;
    orderAccessToken?: string;
    idempotencyKey?: string;
  };

  if (!orderId || !orderAccessToken) {
    throw new AppError('orderId and orderAccessToken are required', 400, 'MISSING_PARAMETERS');
  }

  if (idempotencyKey) {
    const existing = await Payment.findOne({ idempotencyKey }).lean();
    if (existing) {
      res.json({ success: true, data: existing, deduplicated: true });
      return;
    }
  }

  const order = await Order.findOne({ _id: orderId, orderAccessToken });
  if (!order) {
    throw new AppError('Order not found or unauthorized', 404, 'ORDER_NOT_FOUND');
  }

  if (order.paymentStatus === 'paid') {
    throw new AppError('Order is already paid', 409, 'ALREADY_PAID');
  }

  const receiptNumber = generateReceiptNumber();
  const rzpOrder = await createRazorpayOrder({
    amountInRupees: order.totalAmount,
    currency: 'INR',
    receipt: receiptNumber,
    notes: {
      orderId: order._id.toString(),
      orderNumber: order.orderNumber,
      tableNumber: String(order.tableNumber),
    },
  });

  const payment = await Payment.create({
    orderId: order._id,
    orderNumber: order.orderNumber,
    idempotencyKey,
    method: 'razorpay',
    provider: 'razorpay',
    amount: order.totalAmount,
    currency: rzpOrder.currency,
    status: 'created',
    razorpayOrderId: rzpOrder.id,
    razorpaySignatureVerified: false,
    receiptNumber,
  });

  res.status(201).json({
    success: true,
    data: {
      paymentId: payment._id.toString(),
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: env.RAZORPAY_KEY_ID,
      receiptNumber,
    },
  });
}

export async function verifyRazorpayPayment(req: Request, res: Response): Promise<void> {
  const {
    orderId,
    orderAccessToken,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  } = req.body as {
    orderId?: string;
    orderAccessToken?: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  };

  if (!orderId || !orderAccessToken || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    throw new AppError('Missing Razorpay verification parameters', 400, 'MISSING_VERIFICATION_FIELDS');
  }

  const order = await Order.findOne({ _id: orderId, orderAccessToken });
  if (!order) {
    throw new AppError('Order not found or unauthorized', 404, 'ORDER_NOT_FOUND');
  }

  const payment = await Payment.findOne({ orderId: order._id, razorpayOrderId });
  if (!payment) {
    throw new AppError('Payment record not found', 404, 'PAYMENT_NOT_FOUND');
  }

  const isValid = verifyRazorpayPaymentSignature({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });

  if (!isValid) {
    payment.status = 'failed';
    payment.failureReason = 'Signature verification failed';
    await payment.save();
    order.paymentStatus = 'failed';
    await order.save();
    throw new AppError('Payment signature verification failed', 400, 'INVALID_PAYMENT_SIGNATURE');
  }

  payment.razorpayPaymentId = razorpayPaymentId;
  payment.razorpaySignatureVerified = true;
  payment.status = 'paid';
  payment.paidAt = new Date();
  await payment.save();

  order.paymentMethod = 'razorpay';
  order.paymentStatus = 'paid';
  await order.save();

  const io = getIO();
  io?.to(`order:${order._id.toString()}`).emit('order:updated', order);
  io?.to('waiter').emit('order:updated', order);
  io?.to('admin').emit('payment:updated', payment);

  res.json({ success: true, data: { order, payment } });
}

export async function recordCounterPayment(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Staff authentication required', 401, 'UNAUTHORIZED');
  }
  const { orderId, method } = req.body as {
    orderId?: string;
    method?: 'counter_cash' | 'counter_upi';
  };
  if (!orderId) {
    throw new AppError('orderId is required', 400, 'MISSING_ORDER_ID');
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  }

  if (order.paymentStatus === 'paid') {
    throw new AppError('Order payment is already recorded as paid', 409, 'ALREADY_PAID');
  }

  const payMethod = method === 'counter_upi' ? 'counter_upi' : 'counter_cash';
  const payment = await Payment.create({
    orderId: order._id,
    orderNumber: order.orderNumber,
    method: payMethod,
    provider: 'counter',
    amount: order.totalAmount,
    currency: 'INR',
    status: 'paid',
    razorpaySignatureVerified: false,
    recordedBy: req.user.userId as unknown as typeof Payment.prototype.recordedBy,
    receiptNumber: generateReceiptNumber(),
    paidAt: new Date(),
  });

  order.paymentMethod = payMethod;
  order.paymentStatus = 'paid';
  await order.save();

  await recordAuditLog({
    actorId: req.user.userId,
    actorEmail: req.user.email,
    actorRole: req.user.role,
    action: 'COUNTER_PAYMENT_RECORDED',
    resourceType: 'Payment',
    resourceId: payment._id.toString(),
    details: { orderNumber: order.orderNumber, amount: payment.amount, method: payMethod },
    ipAddress: req.ip,
  });

  const io = getIO();
  io?.to(`order:${order._id.toString()}`).emit('order:updated', order);
  io?.to('waiter').emit('order:updated', order);
  io?.to('admin').emit('payment:updated', payment);

  res.status(201).json({ success: true, data: { order, payment } });
}

export async function markPaymentFailed(req: Request, res: Response): Promise<void> {
  const { orderId, orderAccessToken, reason } = req.body as {
    orderId?: string;
    orderAccessToken?: string;
    reason?: string;
  };
  if (!orderId || !orderAccessToken) {
    throw new AppError('orderId and orderAccessToken are required', 400, 'MISSING_PARAMETERS');
  }
  const order = await Order.findOne({ _id: orderId, orderAccessToken });
  if (!order) {
    throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  }
  if (order.paymentStatus === 'paid') {
    throw new AppError('Paid orders cannot be marked failed', 409, 'ALREADY_PAID');
  }

  order.paymentStatus = 'failed';
  await order.save();

  await Payment.findOneAndUpdate(
    { orderId: order._id, status: { $in: ['created', 'pending'] } },
    { status: 'failed', failureReason: reason || 'Payment cancelled or failed at checkout' }
  );

  res.json({ success: true, data: order });
}

export async function handleRazorpayWebhook(req: Request, res: Response): Promise<void> {
  const signature = req.headers['x-razorpay-signature'] as string | undefined;
  const rawBody =
    typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});

  if (!signature || !verifyRazorpayWebhookSignature(rawBody, signature)) {
    throw new AppError('Invalid Razorpay webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
  }

  const event = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const entity = event?.payload?.payment?.entity;

  if (event?.event === 'payment.captured' && entity?.order_id) {
    const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
    if (payment && payment.status !== 'paid') {
      payment.status = 'paid';
      payment.razorpayPaymentId = entity.id;
      payment.razorpaySignatureVerified = true;
      payment.paidAt = new Date();
      await payment.save();

      await Order.findByIdAndUpdate(payment.orderId, {
        paymentStatus: 'paid',
        paymentMethod: 'razorpay',
      });
    }
  } else if (event?.event === 'payment.failed' && entity?.order_id) {
    const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
    if (payment && payment.status !== 'paid') {
      payment.status = 'failed';
      payment.failureReason = entity.error_description || 'Webhook payment.failed';
      await payment.save();
      await Order.findByIdAndUpdate(payment.orderId, { paymentStatus: 'failed' });
    }
  }

  res.json({ success: true, received: true });
}

export async function getGuestPaymentReceipt(req: Request, res: Response): Promise<void> {
  const { orderId } = req.params;
  const accessToken = req.query.accessToken as string | undefined;
  if (!accessToken) {
    throw new AppError('Order access token required', 401, 'ORDER_TOKEN_REQUIRED');
  }
  const order = await Order.findOne({ _id: orderId, orderAccessToken: accessToken }).lean();
  if (!order) {
    throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  }
  const payments = await Payment.find({ orderId: order._id }).sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: { order, payments } });
}

export async function listPayments(_req: Request, res: Response): Promise<void> {
  const payments = await Payment.find().sort({ createdAt: -1 }).limit(200).lean();
  res.json({ success: true, data: payments });
}
