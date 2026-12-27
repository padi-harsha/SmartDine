import type { NextFunction, Request, RequestHandler, Response } from 'express';
import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { getDatabaseDiagnostics } from '../config/db.js';
import { env } from '../config/env.js';
import * as adminController from '../controllers/adminController.js';
import * as assistantController from '../controllers/assistantController.js';
import * as authController from '../controllers/authController.js';
import * as menuController from '../controllers/menuController.js';
import * as orderController from '../controllers/orderController.js';
import * as paymentController from '../controllers/paymentController.js';
import * as reviewOfferController from '../controllers/reviewOfferController.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, code: 'RATE_LIMITED', message: 'Too many login attempts, try again later' },
});

const orderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

const assistantLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
});

export const apiRouter = Router();

apiRouter.get('/health', asyncHandler(async (_req, res) => {
  const db = await getDatabaseDiagnostics();
  const statusCode = db.connected ? 200 : 503;
  res.status(statusCode).json({
    success: db.connected,
    status: db.connected ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    database: db,
    integrations: {
      razorpayConfigured: env.isRazorpayConfigured,
      geminiConfigured: env.isGeminiConfigured,
    },
  });
}));

// Public Restaurant & Menu Routes
apiRouter.get('/settings', asyncHandler(menuController.getPublicSettings));
apiRouter.get('/categories', asyncHandler(menuController.listCategories));
apiRouter.get('/menu', asyncHandler(menuController.listMenuItems));
apiRouter.get('/menu/:idOrSlug', asyncHandler(menuController.getMenuItemBySlugOrId));

// QR Table Validation, Selection & Guest Service Requests
apiRouter.get('/tables', asyncHandler(async (req, res) => {
  const { listPublicTables } = await import('../controllers/tableController.js');
  await listPublicTables(req, res);
}));
apiRouter.post('/tables/select', orderLimiter, asyncHandler(async (req, res) => {
  const { selectTable } = await import('../controllers/tableController.js');
  await selectTable(req, res);
}));
apiRouter.get('/tables/validate-qr', asyncHandler(async (req, res) => {
  const { validateTableQr } = await import('../controllers/tableController.js');
  await validateTableQr(req, res);
}));
apiRouter.post('/service-requests', orderLimiter, asyncHandler(async (req, res) => {
  const { createServiceRequest } = await import('../controllers/tableController.js');
  await createServiceRequest(req, res);
}));

// Guest Ordering & Tracking
apiRouter.post('/orders/preview', orderLimiter, asyncHandler(orderController.previewOrderTotals));
apiRouter.post('/orders', orderLimiter, asyncHandler(orderController.createOrder));
apiRouter.get('/orders/session', asyncHandler(orderController.getSessionOrders));
apiRouter.get('/orders/:id/track', asyncHandler(orderController.getGuestOrder));

// Guest Payments
apiRouter.get('/payments/config', asyncHandler(paymentController.getPaymentConfig));
apiRouter.post('/payments/razorpay/create-order', orderLimiter, asyncHandler(paymentController.initiateRazorpayPayment));
apiRouter.post('/payments/razorpay/verify', orderLimiter, asyncHandler(paymentController.verifyRazorpayPayment));
apiRouter.post('/payments/razorpay/fail', orderLimiter, asyncHandler(paymentController.markPaymentFailed));
apiRouter.get('/payments/receipt/:orderId', asyncHandler(paymentController.getGuestPaymentReceipt));

// Public Offers, Reviews, AI Assistant
apiRouter.get('/offers', asyncHandler(reviewOfferController.listPublicOffers));
apiRouter.get('/reviews', asyncHandler(reviewOfferController.listPublicReviews));
apiRouter.post('/reviews', orderLimiter, asyncHandler(reviewOfferController.submitReview));
apiRouter.post('/assistant/chat', assistantLimiter, asyncHandler(assistantController.chatWithFoodAssistant));

// Staff Auth Routes
apiRouter.post('/auth/login', authLimiter, asyncHandler(authController.login));
apiRouter.post('/auth/refresh', authLimiter, asyncHandler(authController.refreshSession));
apiRouter.post('/auth/logout', requireAuth, asyncHandler(authController.logout));
apiRouter.get('/auth/me', requireAuth, asyncHandler(authController.getMe));

// Kitchen & Waiter Operations
apiRouter.get(
  '/staff/orders',
  requireAuth,
  requireRoles('admin', 'manager', 'kitchen', 'waiter'),
  asyncHandler(orderController.listStaffOrders)
);
apiRouter.patch(
  '/staff/orders/:id/status',
  requireAuth,
  requireRoles('admin', 'manager', 'kitchen', 'waiter'),
  asyncHandler(orderController.updateOrderStatus)
);
apiRouter.get(
  '/waiter/overview',
  requireAuth,
  requireRoles('admin', 'manager', 'waiter'),
  asyncHandler(async (req, res) => {
    const { getWaiterOverview } = await import('../controllers/tableController.js');
    await getWaiterOverview(req, res);
  })
);
apiRouter.get(
  '/staff/service-requests',
  requireAuth,
  requireRoles('admin', 'manager', 'waiter'),
  asyncHandler(async (req, res) => {
    const { listServiceRequests } = await import('../controllers/tableController.js');
    await listServiceRequests(req, res);
  })
);
apiRouter.patch(
  '/staff/service-requests/:id',
  requireAuth,
  requireRoles('admin', 'manager', 'waiter'),
  asyncHandler(async (req, res) => {
    const { updateServiceRequest } = await import('../controllers/tableController.js');
    await updateServiceRequest(req, res);
  })
);
apiRouter.post(
  '/staff/tables/:id/close-session',
  requireAuth,
  requireRoles('admin', 'manager', 'waiter'),
  asyncHandler(async (req, res) => {
    const { closeTableSession } = await import('../controllers/tableController.js');
    await closeTableSession(req, res);
  })
);
apiRouter.post(
  '/staff/payments/counter',
  requireAuth,
  requireRoles('admin', 'manager', 'waiter'),
  asyncHandler(paymentController.recordCounterPayment)
);

// Admin & Manager Routes
apiRouter.get(
  '/admin/analytics',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(adminController.getAdminAnalytics)
);
apiRouter.get(
  '/admin/reports/sales.csv',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(adminController.exportSalesCsv)
);
apiRouter.patch(
  '/admin/settings',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(adminController.updateRestaurantSettings)
);

apiRouter.post(
  '/admin/categories',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(menuController.createCategory)
);
apiRouter.patch(
  '/admin/categories/:id',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(menuController.updateCategory)
);
apiRouter.delete(
  '/admin/categories/:id',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(menuController.deleteCategory)
);

apiRouter.post(
  '/admin/menu/upload-image',
  requireAuth,
  requireRoles('admin', 'manager'),
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }),
  asyncHandler(menuController.uploadDishImage)
);
apiRouter.post(
  '/admin/menu',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(menuController.createMenuItem)
);
apiRouter.patch(
  '/admin/menu/:id',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(menuController.updateMenuItem)
);
apiRouter.delete(
  '/admin/menu/:id',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(menuController.deleteMenuItem)
);

apiRouter.get(
  '/admin/tables',
  requireAuth,
  requireRoles('admin', 'manager', 'waiter'),
  asyncHandler(async (req, res) => {
    const { listTables } = await import('../controllers/tableController.js');
    await listTables(req, res);
  })
);
apiRouter.post(
  '/admin/tables',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(async (req, res) => {
    const { createTable } = await import('../controllers/tableController.js');
    await createTable(req, res);
  })
);
apiRouter.patch(
  '/admin/tables/:id',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(async (req, res) => {
    const { updateTable } = await import('../controllers/tableController.js');
    await updateTable(req, res);
  })
);
apiRouter.post(
  '/admin/tables/:id/regenerate-token',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(async (req, res) => {
    const { regenerateTableToken } = await import('../controllers/tableController.js');
    await regenerateTableToken(req, res);
  })
);

apiRouter.get(
  '/admin/offers',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(reviewOfferController.listAllOffersAdmin)
);
apiRouter.post(
  '/admin/offers',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(reviewOfferController.createOffer)
);
apiRouter.patch(
  '/admin/offers/:id',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(reviewOfferController.updateOffer)
);
apiRouter.delete(
  '/admin/offers/:id',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(reviewOfferController.deleteOffer)
);

apiRouter.get(
  '/admin/coupons',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(reviewOfferController.listCouponsAdmin)
);
apiRouter.post(
  '/admin/coupons',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(reviewOfferController.createCoupon)
);
apiRouter.patch(
  '/admin/coupons/:id',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(reviewOfferController.updateCoupon)
);
apiRouter.delete(
  '/admin/coupons/:id',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(reviewOfferController.deleteCoupon)
);

apiRouter.get(
  '/admin/reviews',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(reviewOfferController.listAllReviewsAdmin)
);
apiRouter.patch(
  '/admin/reviews/:id/moderate',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(reviewOfferController.moderateReview)
);

apiRouter.get(
  '/admin/payments',
  requireAuth,
  requireRoles('admin', 'manager'),
  asyncHandler(paymentController.listPayments)
);

apiRouter.get(
  '/admin/staff',
  requireAuth,
  requireRoles('admin'),
  asyncHandler(adminController.listStaff)
);
apiRouter.post(
  '/admin/staff',
  requireAuth,
  requireRoles('admin'),
  asyncHandler(adminController.createStaff)
);
apiRouter.patch(
  '/admin/staff/:id',
  requireAuth,
  requireRoles('admin'),
  asyncHandler(adminController.updateStaff)
);

apiRouter.get(
  '/admin/audit-logs',
  requireAuth,
  requireRoles('admin'),
  asyncHandler(adminController.listAuditLogs)
);
