import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { AuditLog } from '../models/AuditLog.js';
import { MenuItem } from '../models/MenuItem.js';
import { Order } from '../models/Order.js';
import { Payment } from '../models/Payment.js';
import { RestaurantSettings } from '../models/RestaurantSettings.js';
import { Table } from '../models/Table.js';
import { User } from '../models/User.js';
import { recordAuditLog } from '../services/auditService.js';
import {
  createStaffSchema,
  settingsUpdateSchema,
  updateStaffSchema,
} from '../validators/schemas.js';

export async function getAdminAnalytics(_req: Request, res: Response): Promise<void> {
  const [orders, paidPayments, menuItems, tables] = await Promise.all([
    Order.find().sort({ createdAt: -1 }).lean(),
    Payment.find({ status: 'paid' }).lean(),
    MenuItem.find().sort({ orderCount: -1 }).lean(),
    Table.find().lean(),
  ]);

  const totalOrders = orders.length;
  const activeOrders = orders.filter((o) =>
    ['Pending', 'Accepted', 'Preparing', 'Ready', 'Served'].includes(o.status)
  ).length;
  const completedOrders = orders.filter((o) => o.status === 'Completed').length;
  const totalRevenue = paidPayments.reduce((sum, p) => sum + p.amount, 0);
  const averageOrderValue =
    paidPayments.length > 0 ? Math.round((totalRevenue / paidPayments.length) * 100) / 100 : 0;

  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (const order of orders) {
    if (order.status === 'Cancelled' || order.status === 'Rejected') continue;
    const dateKey = new Date(order.createdAt).toISOString().slice(0, 10);
    const entry = dailyMap.get(dateKey) || { date: dateKey, revenue: 0, orders: 0 };
    entry.orders += 1;
    if (order.paymentStatus === 'paid') {
      entry.revenue = Math.round((entry.revenue + order.totalAmount) * 100) / 100;
    }
    dailyMap.set(dateKey, entry);
  }

  const revenueSeries = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  const statusBreakdownMap = new Map<string, number>();
  for (const o of orders) {
    statusBreakdownMap.set(o.status, (statusBreakdownMap.get(o.status) || 0) + 1);
  }
  const statusBreakdown = Array.from(statusBreakdownMap.entries()).map(([status, count]) => ({
    status,
    count,
  }));

  const popularDishes = menuItems.slice(0, 8).map((item) => ({
    id: item._id.toString(),
    name: item.name,
    categoryName: item.categoryName,
    orderCount: item.orderCount,
    averageRating: item.averageRating,
    price: item.price,
  }));

  res.json({
    success: true,
    data: {
      summary: {
        totalOrders,
        activeOrders,
        completedOrders,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        averageOrderValue,
        activeTables: tables.filter((t) => t.isActive).length,
        occupiedTables: tables.filter((t) => t.status === 'occupied').length,
      },
      revenueSeries,
      statusBreakdown,
      popularDishes,
    },
  });
}

export async function exportSalesCsv(_req: Request, res: Response): Promise<void> {
  const orders = await Order.find().sort({ createdAt: -1 }).lean();
  const header = [
    'OrderNumber',
    'DateISO',
    'TableNumber',
    'Status',
    'PaymentMethod',
    'PaymentStatus',
    'Subtotal',
    'OfferDiscount',
    'CouponDiscount',
    'TaxAmount',
    'TotalAmount',
  ].join(',');

  const rows = orders.map((o) =>
    [
      o.orderNumber,
      new Date(o.createdAt).toISOString(),
      o.tableNumber,
      o.status,
      o.paymentMethod,
      o.paymentStatus,
      o.subtotal,
      o.offerDiscount,
      o.couponDiscount,
      o.taxAmount,
      o.totalAmount,
    ]
      .map((val) => `"${String(val).replace(/"/g, '""')}"`)
      .join(',')
  );

  const csv = [header, ...rows].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="smartdine-sales-report.csv"');
  res.send(csv);
}

export async function updateRestaurantSettings(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = settingsUpdateSchema.parse(req.body);
  let settings = await RestaurantSettings.findOne();
  if (!settings) {
    settings = await RestaurantSettings.create(parsed);
  } else {
    Object.assign(settings, parsed, { updatedBy: req.user?.userId || null });
    await settings.save();
  }

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'SETTINGS_UPDATED',
    resourceType: 'RestaurantSettings',
    resourceId: settings._id.toString(),
    details: parsed,
    ipAddress: req.ip,
  });

  res.json({ success: true, data: settings });
}

export async function listStaff(_req: Request, res: Response): Promise<void> {
  const staff = await User.find({ role: { $in: ['admin', 'manager', 'kitchen', 'waiter'] } })
    .select('-passwordHash -refreshTokenHash')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: staff });
}

export async function createStaff(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = createStaffSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(parsed.password, 12);
  const user = await User.create({
    name: parsed.name,
    email: parsed.email.toLowerCase(),
    passwordHash,
    role: parsed.role,
    isActive: true,
  });

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'STAFF_CREATED',
    resourceType: 'User',
    resourceId: user._id.toString(),
    details: { email: user.email, role: user.role },
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    data: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    },
  });
}

export async function updateStaff(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = updateStaffSchema.parse(req.body);
  const updateData: Record<string, unknown> = {};
  if (parsed.name !== undefined) updateData.name = parsed.name;
  if (parsed.role !== undefined) updateData.role = parsed.role;
  if (parsed.isActive !== undefined) updateData.isActive = parsed.isActive;
  if (parsed.password) {
    updateData.passwordHash = await bcrypt.hash(parsed.password, 12);
  }

  const user = await User.findByIdAndUpdate(req.params.id, updateData, {
    new: true,
    runValidators: true,
  }).select('-passwordHash -refreshTokenHash');

  if (!user) {
    throw new AppError('Staff account not found', 404, 'STAFF_NOT_FOUND');
  }

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'STAFF_UPDATED',
    resourceType: 'User',
    resourceId: user._id.toString(),
    details: { role: user.role, isActive: user.isActive },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: user });
}

export async function listAuditLogs(_req: Request, res: Response): Promise<void> {
  const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json({ success: true, data: logs });
}
