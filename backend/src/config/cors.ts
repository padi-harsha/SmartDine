import { env } from './env.js';

const devLocalOrigin = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * Single source of truth for HTTP and Socket.IO CORS.
 * Production: only origins listed in CORS_ORIGINS.
 * Development/test: additionally any localhost / 127.0.0.1 port.
 */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  if (env.corsOriginList.includes(origin)) return true;
  return env.NODE_ENV !== 'production' && devLocalOrigin.test(origin);
}
