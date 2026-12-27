import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import {
  type AuthenticatedRequest,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { recordAuditLog } from '../services/auditService.js';
import { loginSchema } from '../validators/schemas.js';

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const isProd = env.NODE_ENV === 'production';
  res.cookie('sd_access_token', accessToken, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: 15 * 60 * 1000,
  });
  res.cookie('sd_refresh_token', refreshToken, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const parsed = loginSchema.parse(req.body);
  const user = await User.findOne({ email: parsed.email.toLowerCase() }).select('+passwordHash');

  if (!user || !user.isActive) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(parsed.password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const payload = {
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
    name: user.name,
  };

  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  user.lastLoginAt = new Date();
  await user.save();

  setAuthCookies(res, accessToken, refreshToken);

  await recordAuditLog({
    actorId: user._id.toString(),
    actorEmail: user.email,
    actorRole: user.role,
    action: 'STAFF_LOGIN',
    resourceType: 'User',
    resourceId: user._id.toString(),
    ipAddress: req.ip,
  });

  res.json({
    success: true,
    data: {
      accessToken,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    },
  });
}

export async function refreshSession(req: Request, res: Response): Promise<void> {
  const token = (req.cookies?.sd_refresh_token as string | undefined) || (req.body?.refreshToken as string | undefined);
  if (!token) {
    throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401, 'REFRESH_INVALID');
  }

  const user = await User.findById(decoded.userId).select('+refreshTokenHash');
  if (!user || !user.isActive || !user.refreshTokenHash) {
    throw new AppError('Session invalidated', 401, 'SESSION_INVALID');
  }

  const matches = await bcrypt.compare(token, user.refreshTokenHash);
  if (!matches) {
    throw new AppError('Refresh token mismatch', 401, 'REFRESH_MISMATCH');
  }

  const payload = {
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
    name: user.name,
  };

  const accessToken = signAccessToken(payload);
  const nextRefreshToken = signRefreshToken(payload);

  user.refreshTokenHash = await bcrypt.hash(nextRefreshToken, 10);
  await user.save();

  setAuthCookies(res, accessToken, nextRefreshToken);

  res.json({
    success: true,
    data: {
      accessToken,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    },
  });
}

export async function logout(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (req.user?.userId) {
    await User.findByIdAndUpdate(req.user.userId, { refreshTokenHash: null });
  }
  res.clearCookie('sd_access_token');
  res.clearCookie('sd_refresh_token');
  res.json({ success: true, message: 'Logged out successfully' });
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Not authenticated', 401, 'UNAUTHORIZED');
  }
  res.json({
    success: true,
    data: { user: req.user },
  });
}
