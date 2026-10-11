import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { loginSchema } from './auth.schema';
import {
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
  REFRESH_TOKEN_COOKIE_NAME,
} from '../../utils/tokens';

export class AuthController {
  /**
   * POST /auth/login
   * Validates phone + password, sets httpOnly refresh token cookie, returns access token
   */
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const validatedInput = loginSchema.parse(req.body);

      const { user, accessToken, refreshToken } = await authService.login(validatedInput);

      // Set httpOnly 7-day secure cookie
      setRefreshTokenCookie(res, refreshToken);

      return res.status(200).json({
        status: 'success',
        message: 'Login successful',
        data: {
          accessToken,
          user,
        },
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'ZodError') {
        return res.status(400).json({
          status: 'error',
          statusCode: 400,
          message: 'Validation failed',
          details: err,
        });
      }
      return res.status(401).json({
        status: 'error',
        statusCode: 401,
        message: err instanceof Error ? err.message : 'Invalid credentials',
      });
    }
  }

  /**
   * POST /auth/refresh
   * Reads httpOnly refresh token from cookie (or body fallback), returns new access token
   */
  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const tokenFromCookie = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
      const tokenFromBody = req.body?.refreshToken;
      const refreshToken = tokenFromCookie || tokenFromBody;

      if (!refreshToken) {
        return res.status(401).json({
          status: 'error',
          statusCode: 401,
          message: 'Refresh token missing. Please log in again.',
        });
      }

      const { accessToken, refreshToken: newRefreshToken, user } =
        await authService.refresh(refreshToken);

      // Rotate refresh token cookie
      setRefreshTokenCookie(res, newRefreshToken);

      return res.status(200).json({
        status: 'success',
        data: {
          accessToken,
          user,
        },
      });
    } catch (err: unknown) {
      clearRefreshTokenCookie(res);
      return res.status(401).json({
        status: 'error',
        statusCode: 401,
        message: err instanceof Error ? err.message : 'Invalid refresh token. Please log in again.',
      });
    }
  }

  /**
   * POST /auth/logout
   * Clears the httpOnly refresh token cookie
   */
  async logout(_req: Request, res: Response) {
    clearRefreshTokenCookie(res);
    return res.status(200).json({
      status: 'success',
      message: 'Logged out successfully.',
    });
  }

  /**
   * GET /auth/me
   * Returns current authenticated user and tenant info (requires requireAuth)
   */
  async getMe(req: Request, res: Response) {
    return res.status(200).json({
      status: 'success',
      data: {
        user: req.user,
      },
    });
  }
}

export const authController = new AuthController();
