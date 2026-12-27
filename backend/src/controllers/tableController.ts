import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import QRCode from 'qrcode';
import { env } from '../config/env.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Order } from '../models/Order.js';
import { ServiceRequest } from '../models/ServiceRequest.js';
import { Table } from '../models/Table.js';
import { TableSession } from '../models/TableSession.js';
import { User } from '../models/User.js';
import { recordAuditLog } from '../services/auditService.js';
import { getIO } from '../sockets/socketServer.js';
import { serviceRequestSchema, tableCreateSchema, tableSelectSchema, tableUpdateSchema } from '../validators/schemas.js';

function generateSecureToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex');
}

async function activateOrResumeTableSession(
  table: {
    _id: { toString(): string };
    tableNumber: number;
    label: string;
    zone: string;
    capacity: number;
    qrToken: string;
    status: string;
  },
  existingSessionToken?: string
) {
  let session = null;
  if (existingSessionToken) {
    session = await TableSession.findOne({
      tableId: table._id,
      sessionToken: existingSessionToken,
      status: { $ne: 'closed' },
      expiresAt: { $gt: new Date() },
    });
  }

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
      sessionToken: generateSecureToken(24),
      guestCount: table.capacity,
      status: 'active',
    });
  }

  if (table.status === 'available') {
    await Table.findByIdAndUpdate(table._id, { status: 'occupied' });
    getIO()?.to('waiter').emit('table:updated', { tableId: table._id.toString(), status: 'occupied' });
  }

  return {
    table: {
      id: table._id.toString(),
      tableNumber: table.tableNumber,
      label: table.label,
      zone: table.zone,
      capacity: table.capacity,
      qrToken: table.qrToken,
    },
    session: {
      id: session._id.toString(),
      sessionToken: session.sessionToken,
      status: session.status,
      startedAt: session.startedAt,
    },
  };
}

export async function listPublicTables(_req: Request, res: Response): Promise<void> {
  const tables = await Table.find({ isActive: true })
    .select('_id tableNumber label zone capacity status isActive')
    .sort({ tableNumber: 1 })
    .lean();

  const data = tables.map((t) => ({
    id: t._id.toString(),
    tableNumber: t.tableNumber,
    label: t.label,
    zone: t.zone,
    capacity: t.capacity,
    status: t.status,
    isActive: t.isActive,
  }));

  res.json({ success: true, data });
}

export async function selectTable(req: Request, res: Response): Promise<void> {
  const parsed = tableSelectSchema.parse(req.body);

  const filter: Record<string, unknown> = {};
  if (parsed.tableId) filter._id = parsed.tableId;
  if (parsed.tableNumber !== undefined) filter.tableNumber = parsed.tableNumber;

  const table = await Table.findOne(filter).lean();
  if (!table) {
    throw new AppError(
      'Selected table was not found. Please choose an available table.',
      404,
      'TABLE_NOT_FOUND'
    );
  }

  if (!table.isActive) {
    throw new AppError(
      `Table ${table.tableNumber} is currently inactive. Please select another table.`,
      403,
      'TABLE_INACTIVE'
    );
  }

  const data = await activateOrResumeTableSession(table, parsed.sessionToken);
  res.json({ success: true, data });
}

export async function validateTableQr(req: Request, res: Response): Promise<void> {
  const token = (req.query.token as string | undefined)?.trim();
  const existingSessionToken = (req.query.sessionToken as string | undefined)?.trim();

  if (!token) {
    throw new AppError('Table QR token is required', 400, 'MISSING_TABLE_TOKEN');
  }

  const table = await Table.findOne({ qrToken: token }).lean();
  if (!table) {
    throw new AppError(
      'Invalid table QR code. Please scan a valid SmartDine table QR code or ask restaurant staff.',
      404,
      'INVALID_TABLE_TOKEN'
    );
  }

  if (!table.isActive) {
    throw new AppError(
      `Table ${table.tableNumber} is currently inactive. Please contact restaurant staff for assistance.`,
      403,
      'TABLE_INACTIVE'
    );
  }

  const data = await activateOrResumeTableSession(table, existingSessionToken);
  res.json({ success: true, data });
}

export async function listTables(_req: Request, res: Response): Promise<void> {
  const tables = await Table.find().sort({ tableNumber: 1 }).lean();
  const activeSessions = await TableSession.find({ status: { $ne: 'closed' } }).lean();
  const sessionByTable = new Map(activeSessions.map((s) => [s.tableId.toString(), s]));

  const data = await Promise.all(
    tables.map(async (t) => {
      const qrUrl = `${env.CLIENT_URL}/menu?table=${t.qrToken}`;
      const qrDataUrl = await QRCode.toDataURL(qrUrl, {
        width: 320,
        margin: 2,
        color: { dark: '#242319', light: '#F8F5ED' },
      });
      const session = sessionByTable.get(t._id.toString()) || null;
      return {
        ...t,
        qrUrl,
        qrDataUrl,
        activeSession: session,
      };
    })
  );

  res.json({ success: true, data });
}

export async function createTable(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = tableCreateSchema.parse(req.body);
  const qrToken = generateSecureToken(20);
  let assignedWaiterName = '';
  if (parsed.assignedWaiterId) {
    const waiter = await User.findById(parsed.assignedWaiterId).select('name').lean();
    assignedWaiterName = waiter?.name || '';
  }

  const table = await Table.create({
    tableNumber: parsed.tableNumber,
    label: parsed.label || `Table ${parsed.tableNumber}`,
    capacity: parsed.capacity,
    zone: parsed.zone,
    isActive: parsed.isActive,
    assignedWaiterId: parsed.assignedWaiterId || null,
    assignedWaiterName,
    qrToken,
  });

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'TABLE_CREATED',
    resourceType: 'Table',
    resourceId: table._id.toString(),
    details: { tableNumber: table.tableNumber },
    ipAddress: req.ip,
  });

  const qrUrl = `${env.CLIENT_URL}/menu?table=${table.qrToken}`;
  const qrDataUrl = await QRCode.toDataURL(qrUrl, {
    width: 320,
    margin: 2,
    color: { dark: '#242319', light: '#F8F5ED' },
  });

  res.status(201).json({
    success: true,
    data: { ...table.toObject(), qrUrl, qrDataUrl },
  });
}

export async function updateTable(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = tableUpdateSchema.parse(req.body);
  const updateData: Record<string, unknown> = { ...parsed };
  if (parsed.assignedWaiterId !== undefined) {
    if (parsed.assignedWaiterId) {
      const waiter = await User.findById(parsed.assignedWaiterId).select('name').lean();
      updateData.assignedWaiterName = waiter?.name || '';
    } else {
      updateData.assignedWaiterId = null;
      updateData.assignedWaiterName = '';
    }
  }
  const table = await Table.findByIdAndUpdate(req.params.id, updateData, {
    new: true,
    runValidators: true,
  });
  if (!table) {
    throw new AppError('Table not found', 404, 'TABLE_NOT_FOUND');
  }

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'TABLE_UPDATED',
    resourceType: 'Table',
    resourceId: table._id.toString(),
    details: parsed,
    ipAddress: req.ip,
  });

  res.json({ success: true, data: table });
}

export async function regenerateTableToken(req: AuthenticatedRequest, res: Response): Promise<void> {
  const table = await Table.findById(req.params.id);
  if (!table) {
    throw new AppError('Table not found', 404, 'TABLE_NOT_FOUND');
  }

  table.qrToken = generateSecureToken(20);
  await table.save();

  await TableSession.updateMany(
    { tableId: table._id, status: { $ne: 'closed' } },
    { status: 'closed', closedAt: new Date() }
  );

  await recordAuditLog({
    actorId: req.user?.userId,
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action: 'TABLE_TOKEN_REGENERATED',
    resourceType: 'Table',
    resourceId: table._id.toString(),
    details: { tableNumber: table.tableNumber },
    ipAddress: req.ip,
  });

  const qrUrl = `${env.CLIENT_URL}/menu?table=${table.qrToken}`;
  const qrDataUrl = await QRCode.toDataURL(qrUrl, {
    width: 320,
    margin: 2,
    color: { dark: '#242319', light: '#F8F5ED' },
  });

  res.json({ success: true, data: { ...table.toObject(), qrUrl, qrDataUrl } });
}

export async function closeTableSession(req: AuthenticatedRequest, res: Response): Promise<void> {
  const table = await Table.findById(req.params.id);
  if (!table) {
    throw new AppError('Table not found', 404, 'TABLE_NOT_FOUND');
  }

  await TableSession.updateMany(
    { tableId: table._id, status: { $ne: 'closed' } },
    { status: 'closed', closedAt: new Date() }
  );
  table.status = 'available';
  await table.save();

  getIO()?.to('waiter').emit('table:updated', { tableId: table._id.toString(), status: 'available' });

  res.json({ success: true, message: `Table ${table.tableNumber} session closed` });
}

export async function createServiceRequest(req: Request, res: Response): Promise<void> {
  const parsed = serviceRequestSchema.parse(req.body);
  const table = await Table.findOne({ qrToken: parsed.tableToken, isActive: true });
  if (!table) {
    throw new AppError('Invalid or inactive table token', 404, 'INVALID_TABLE_TOKEN');
  }

  let session = parsed.sessionToken
    ? await TableSession.findOne({
        tableId: table._id,
        sessionToken: parsed.sessionToken,
        status: { $ne: 'closed' },
      })
    : null;

  if (!session) {
    session = await TableSession.findOne({
      tableId: table._id,
      status: { $ne: 'closed' },
    });
  }

  if (!session) {
    session = await TableSession.create({
      tableId: table._id,
      tableNumber: table.tableNumber,
      sessionToken: generateSecureToken(24),
      status: parsed.type === 'bill_request' ? 'bill_requested' : 'active',
    });
  } else if (parsed.type === 'bill_request') {
    session.status = 'bill_requested';
    await session.save();
  }

  const serviceReq = await ServiceRequest.create({
    tableId: table._id,
    tableNumber: table.tableNumber,
    sessionId: session._id,
    type: parsed.type,
    note: parsed.note,
  });

  const io = getIO();
  io?.to('waiter').emit('service-request:new', serviceReq);
  io?.to('admin').emit('service-request:new', serviceReq);

  res.status(201).json({ success: true, data: serviceReq });
}

export async function listServiceRequests(req: Request, res: Response): Promise<void> {
  const status = req.query.status as string | undefined;
  const filter = status ? { status } : { status: { $in: ['open', 'acknowledged'] } };
  const requests = await ServiceRequest.find(filter).sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: requests });
}

export async function updateServiceRequest(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = req.body?.status;
  if (!['acknowledged', 'resolved'].includes(status)) {
    throw new AppError('Invalid service request status', 400, 'INVALID_STATUS');
  }

  const updateData: Record<string, unknown> = {
    status,
    handledBy: req.user?.userId || null,
  };
  if (status === 'resolved') {
    updateData.resolvedAt = new Date();
  }

  const updated = await ServiceRequest.findByIdAndUpdate(req.params.id, updateData, { new: true });
  if (!updated) {
    throw new AppError('Service request not found', 404, 'SERVICE_REQUEST_NOT_FOUND');
  }

  getIO()?.to('waiter').emit('service-request:updated', updated);
  getIO()?.to(`table:${updated.tableId.toString()}`).emit('service-request:updated', updated);

  res.json({ success: true, data: updated });
}

export async function getWaiterOverview(_req: Request, res: Response): Promise<void> {
  const [tables, readyOrders, activeOrders, serviceRequests] = await Promise.all([
    Table.find().sort({ tableNumber: 1 }).lean(),
    Order.find({ status: 'Ready' }).sort({ readyAt: 1, createdAt: 1 }).lean(),
    Order.find({
      status: { $in: ['Pending', 'Accepted', 'Preparing', 'Ready', 'Served'] },
    })
      .sort({ createdAt: -1 })
      .lean(),
    ServiceRequest.find({ status: { $in: ['open', 'acknowledged'] } })
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  res.json({
    success: true,
    data: {
      tables,
      readyOrders,
      activeOrders,
      serviceRequests,
    },
  });
}
