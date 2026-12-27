import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { isAllowedOrigin } from './config/cors.js';
import { env } from './config/env.js';
import * as paymentController from './controllers/paymentController.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { sanitizeNoSqlInput } from './middleware/sanitize.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
      credentials: true,
    })
  );

  // Raw body route for Razorpay webhook HMAC signature verification
  app.post(
    '/api/v1/payments/razorpay/webhook',
    express.text({ type: 'application/json' }),
    (req, res, next) => {
      Promise.resolve(paymentController.handleRazorpayWebhook(req, res)).catch(next);
    }
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser(env.COOKIE_SECRET));
  app.use(sanitizeNoSqlInput);

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

  app.use('/api/v1', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
