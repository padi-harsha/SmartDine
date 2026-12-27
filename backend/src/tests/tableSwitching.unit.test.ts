import type { Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createOrder } from '../controllers/orderController.js';
import { listPublicTables, selectTable, validateTableQr } from '../controllers/tableController.js';
import { AppError } from '../middleware/errorHandler.js';
import { MenuItem } from '../models/MenuItem.js';
import { Order } from '../models/Order.js';
import { Table } from '../models/Table.js';
import { TableSession } from '../models/TableSession.js';
import * as pricingService from '../services/pricingService.js';

function createMockRes() {
  const res: Partial<Response> = {
    statusCode: 200,
    status(code: number) {
      this.statusCode = code;
      return this as Response;
    },
    json: vi.fn().mockImplementation(function (this: Response, payload: unknown) {
      return payload;
    }) as unknown as Response['json'],
  };
  return res as Response & { json: ReturnType<typeof vi.fn> };
}

describe('Table Selection, Switching, QR Validation & Order Isolation (Controller Unit Suite)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists active tables sorted by tableNumber without exposing qrToken', async () => {
    const activeRows = [
      {
        _id: { toString: () => '507f1f77bcf86cd799439001' },
        tableNumber: 1,
        label: 'Table 1',
        zone: 'Main Dining',
        capacity: 4,
        status: 'available',
        isActive: true,
      },
      {
        _id: { toString: () => '507f1f77bcf86cd799439002' },
        tableNumber: 2,
        label: 'Table 2',
        zone: 'Courtyard',
        capacity: 6,
        status: 'occupied',
        isActive: true,
      },
    ];

    const lean = vi.fn().mockResolvedValue(activeRows);
    const sort = vi.fn().mockReturnValue({ lean });
    const select = vi.fn().mockReturnValue({ sort });
    const findSpy = vi.spyOn(Table, 'find').mockReturnValue({ select } as never);

    const res = createMockRes();
    await listPublicTables({} as Request, res);

    expect(findSpy).toHaveBeenCalledWith({ isActive: true });
    expect(sort).toHaveBeenCalledWith({ tableNumber: 1 });
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: [
        {
          id: '507f1f77bcf86cd799439001',
          tableNumber: 1,
          label: 'Table 1',
          zone: 'Main Dining',
          capacity: 4,
          status: 'available',
          isActive: true,
        },
        {
          id: '507f1f77bcf86cd799439002',
          tableNumber: 2,
          label: 'Table 2',
          zone: 'Courtyard',
          capacity: 6,
          status: 'occupied',
          isActive: true,
        },
      ],
    });
  });

  it('validates table selection on backend and rejects invalid, missing, or inactive tables', async () => {
    await expect(
      selectTable({ body: {} } as Request, createMockRes())
    ).rejects.toThrow();

    vi.spyOn(Table, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);

    await expect(
      selectTable({ body: { tableNumber: 99 } } as Request, createMockRes())
    ).rejects.toMatchObject({ statusCode: 404, code: 'TABLE_NOT_FOUND' });

    vi.spyOn(Table, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: { toString: () => '507f1f77bcf86cd799439099' },
        tableNumber: 99,
        label: 'Table 99',
        zone: 'Patio',
        capacity: 2,
        qrToken: 'inactive-qr-token-1234',
        status: 'available',
        isActive: false,
      }),
    } as never);

    await expect(
      selectTable(
        { body: { tableId: '507f1f77bcf86cd799439099', tableNumber: 99 } } as Request,
        createMockRes()
      )
    ).rejects.toBeInstanceOf(AppError);
  });

  it('activates a new session when switching to an active table or scanning a new QR code', async () => {
    const newTableDoc = {
      _id: { toString: () => '507f1f77bcf86cd799439003' },
      tableNumber: 3,
      label: 'Table 3',
      zone: 'Main Dining',
      capacity: 4,
      qrToken: 'qr-token-table-03-xyz',
      status: 'available',
      isActive: true,
    };

    vi.spyOn(Table, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue(newTableDoc),
    } as never);
    vi.spyOn(Table, 'findByIdAndUpdate').mockResolvedValue(newTableDoc as never);

    const findSessionSpy = vi.spyOn(TableSession, 'findOne').mockResolvedValue(null);
    const createdSession = {
      _id: { toString: () => 'sess-03' },
      sessionToken: 'new-session-token-for-table-3',
      status: 'active',
      startedAt: new Date('2026-12-08T15:00:00.000Z'),
    };
    const createSessionSpy = vi
      .spyOn(TableSession, 'create')
      .mockResolvedValue(createdSession as never);

    const res = createMockRes();
    await selectTable(
      {
        body: {
          tableId: '507f1f77bcf86cd799439003',
          tableNumber: 3,
          sessionToken: 'old-table-1-session-token',
        },
      } as Request,
      res
    );

    expect(findSessionSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        tableId: newTableDoc._id,
        sessionToken: 'old-table-1-session-token',
      })
    );
    expect(createSessionSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        tableId: newTableDoc._id,
        tableNumber: 3,
        status: 'active',
      })
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: {
        table: {
          id: '507f1f77bcf86cd799439003',
          tableNumber: 3,
          label: 'Table 3',
          zone: 'Main Dining',
          capacity: 4,
          qrToken: 'qr-token-table-03-xyz',
        },
        session: {
          id: 'sess-03',
          sessionToken: 'new-session-token-for-table-3',
          status: 'active',
          startedAt: createdSession.startedAt,
        },
      },
    });

    // Scanning a new QR code also selects that table via validateTableQr
    const qrRes = createMockRes();
    await validateTableQr(
      { query: { token: 'qr-token-table-03-xyz', sessionToken: 'old-table-1-session-token' } } as unknown as Request,
      qrRes
    );
    expect(qrRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          table: expect.objectContaining({ tableNumber: 3, qrToken: 'qr-token-table-03-xyz' }),
        }),
      })
    );
  });

  it('creates new orders with the newly selected tableNumber without touching existing orders', async () => {
    const table2Doc = {
      _id: { toString: () => '507f1f77bcf86cd799439002' },
      tableNumber: 2,
      label: 'Table 2',
      zone: 'Main Dining',
      capacity: 4,
      qrToken: 'qr-token-table-02-abc',
      status: 'occupied',
      isActive: true,
      save: vi.fn(),
    };
    const session2Doc = {
      _id: { toString: () => 'sess-02' },
      sessionToken: 'session-table-02-token',
    };

    vi.spyOn(Table, 'findOne').mockResolvedValue(table2Doc as never);
    vi.spyOn(TableSession, 'findOne').mockResolvedValue(session2Doc as never);
    vi.spyOn(pricingService, 'calculateServerOrderTotals').mockResolvedValue({
      items: [
        {
          menuItemId: '507f1f77bcf86cd799439011',
          name: 'Paneer Tikka',
          imageUrl: '/images/dishes/paneer-tikka.webp',
          quantity: 1,
          unitPrice: 320,
          addOns: [],
          customizations: [],
          addOnTotal: 0,
          lineTotal: 320,
          specialInstructions: '',
        },
      ],
      subtotal: 320,
      offerDiscount: 0,
      appliedOfferId: null,
      appliedOfferTitle: '',
      couponCode: null,
      couponDiscount: 0,
      taxAmount: 16,
      taxRatePercent: 5,
      serviceCharge: 0,
      totalAmount: 336,
    } as never);

    const createOrderSpy = vi.spyOn(Order, 'create').mockImplementation(
      async (doc: unknown) => ({ ...(doc as Record<string, unknown>), _id: 'ord-2' }) as never
    );
    const updateManyOrdersSpy = vi.spyOn(Order, 'updateMany');
    const updateOneOrderSpy = vi.spyOn(Order, 'updateOne');
    vi.spyOn(MenuItem, 'findByIdAndUpdate').mockResolvedValue(null);

    const res = createMockRes();
    await createOrder(
      {
        body: {
          tableToken: 'qr-token-table-02-abc',
          sessionToken: 'session-table-02-token',
          customerName: 'Guest',
          paymentMethod: 'counter_cash',
          items: [{ menuItemId: '507f1f77bcf86cd799439011', quantity: 1 }],
        },
      } as Request,
      res
    );

    expect(createOrderSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        tableId: table2Doc._id,
        tableNumber: 2,
        sessionId: session2Doc._id,
        sessionToken: 'session-table-02-token',
      })
    );
    expect(updateManyOrdersSpy).not.toHaveBeenCalled();
    expect(updateOneOrderSpy).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(201);
  });
});
