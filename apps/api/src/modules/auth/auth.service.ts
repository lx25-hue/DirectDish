import { prisma } from '../../config/prisma';
import { comparePassword, hashPassword } from '../../utils/crypto';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  AuthUserPayload,
} from '../../utils/tokens';
import { LoginInput } from './auth.schema';
import { Role } from '@prisma/client';

export class AuthService {
  /**
   * Authenticates user via phone & password, returning access token & refresh token
   */
  async login(input: LoginInput) {
    // Normalise phone: digits only, strip leading +91
    const cleanPhone = input.phone.trim().replace(/^\+91/, '').replace(/\D/g, '');

    // In a multi-tenant DB, users across different restaurants could share phone numbers
    // Fetch all active matching users to find the one matching the password
    const users = await prisma.user.findMany({
      where: {
        phone: { in: [input.phone.trim(), cleanPhone] },
        isActive: true,
      },
      include: {
        restaurant: true,
      },
    });

    if (!users || users.length === 0) {
      throw new Error('Invalid phone number or password.');
    }

    let authenticatedUser = null;
    for (const u of users) {
      const isValid = await comparePassword(input.password, u.passwordHash);
      if (isValid) {
        authenticatedUser = u;
        break;
      }
    }

    if (!authenticatedUser) {
      throw new Error('Invalid phone number or password.');
    }

    const user = authenticatedUser;

    if (user.role !== Role.SUPER_ADMIN && (!user.restaurant || !user.restaurant.isActive)) {
      throw new Error('Restaurant account is inactive or disabled.');
    }

    const payload: AuthUserPayload = {
      userId: user.id,
      restaurantId: user.restaurantId || '',
      role: user.role,
      phone: user.phone,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    return {
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        restaurantId: user.restaurantId,
        restaurantName: user.restaurant?.name || 'Platform Administrator',
      },
      accessToken,
      refreshToken,
    };
  }

  /**
   * Verifies refresh token and generates a fresh access token
   */
  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new Error('Refresh token is required.');
    }

    const decoded = verifyRefreshToken(refreshToken);

    const user = await prisma.user.findFirst({
      where: {
        id: decoded.userId,
        isActive: true,
      },
      include: {
        restaurant: true,
      },
    });

    if (!user) {
      throw new Error('User session is invalid or user no longer exists.');
    }

    if (user.role !== Role.SUPER_ADMIN && (!user.restaurant || !user.restaurant.isActive)) {
      throw new Error('Restaurant account is inactive or disabled.');
    }

    const payload: AuthUserPayload = {
      userId: user.id,
      restaurantId: user.restaurantId || '',
      role: user.role,
      phone: user.phone,
    };

    const newAccessToken = generateAccessToken(payload);
    const newRefreshToken = generateRefreshToken(payload);

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        restaurantId: user.restaurantId,
      },
    };
  }

  /**
   * Helper to seed or create users with hashed passwords
   */
  async createUser(data: {
    restaurantId: string;
    phone: string;
    password: string;
    name: string;
    role?: Role;
  }) {
    const passwordHash = await hashPassword(data.password);
    return prisma.user.create({
      data: {
        restaurantId: data.restaurantId,
        phone: data.phone,
        passwordHash,
        name: data.name,
        role: data.role || Role.WAITER,
      },
    });
  }
}

export const authService = new AuthService();
