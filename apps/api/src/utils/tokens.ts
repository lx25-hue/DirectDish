import { Response } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { env } from '../config/env';

export interface AuthUserPayload {
  userId: string;
  restaurantId: string;
  role: Role;
  phone?: string;
}

export interface TokenPayload extends AuthUserPayload {
  type: 'access' | 'refresh';
}

const ACCESS_TOKEN_EXPIRY = '15m'; // 15 minutes
const REFRESH_TOKEN_EXPIRY = '7d';  // 7 days
export const REFRESH_TOKEN_COOKIE_NAME = 'refreshToken';

/**
 * Generates a short-lived 15-minute JWT access token
 */
export const generateAccessToken = (payload: AuthUserPayload): string => {
  const tokenPayload: TokenPayload = {
    ...payload,
    type: 'access',
  };

  return jwt.sign(tokenPayload, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRY,
  });
};

/**
 * Generates a long-lived 7-day JWT refresh token
 */
export const generateRefreshToken = (payload: AuthUserPayload): string => {
  const tokenPayload: TokenPayload = {
    ...payload,
    type: 'refresh',
  };

  return jwt.sign(tokenPayload, env.JWT_REFRESH_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRY,
  });
};

/**
 * Verifies and decodes an access token
 */
export const verifyAccessToken = (token: string): AuthUserPayload => {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as TokenPayload;
  if (decoded.type !== 'access') {
    throw new Error('Invalid token type: expected access token');
  }
  return {
    userId: decoded.userId,
    restaurantId: decoded.restaurantId,
    role: decoded.role,
    phone: decoded.phone,
  };
};

/**
 * Verifies and decodes a refresh token
 */
export const verifyRefreshToken = (token: string): AuthUserPayload => {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as TokenPayload;
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid token type: expected refresh token');
  }
  return {
    userId: decoded.userId,
    restaurantId: decoded.restaurantId,
    role: decoded.role,
    phone: decoded.phone,
  };
};

/**
 * Sets the refresh token in an HTTP-only secure cookie
 */
export const setRefreshTokenCookie = (res: Response, refreshToken: string): void => {
  const isProduction = env.NODE_ENV === 'production';
  const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;

  res.cookie(REFRESH_TOKEN_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: sevenDaysInMs,
    path: '/',
  });
};

/**
 * Clears the refresh token cookie on logout
 */
export const clearRefreshTokenCookie = (res: Response): void => {
  const isProduction = env.NODE_ENV === 'production';

  res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    path: '/',
  });
};
