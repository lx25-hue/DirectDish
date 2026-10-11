import { Router, Request, Response } from 'express';
import { requireAuth } from '../../middleware/auth';
import { prisma } from '../../config/prisma';
import { restaurantSettingsSchema } from '../restaurant/restaurant.schema';
import { updateSettingsSchema } from '../orders/order.schema';
import { ZodError } from 'zod';

export const settingsRouter = Router();

// Scoped by restaurantId from the token
settingsRouter.use(requireAuth);

/**
 * GET /settings
 * Returns restaurant settings: acceptingOrders, autoAccept, taxPercent, showPricesToCustomer
 */
settingsRouter.get('/', async (req: Request, res: Response) => {
  try {
    const restaurantId = req.user!.restaurantId;

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        id: true,
        name: true,
        slug: true,
        settings: true,
      },
    });

    if (!restaurant) {
      return res.status(404).json({
        status: 'error',
        message: 'Restaurant not found',
      });
    }

    const parsedSettings = restaurantSettingsSchema.parse(restaurant.settings);

    return res.status(200).json({
      status: 'success',
      data: parsedSettings,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve restaurant settings',
    });
  }
});

/**
 * PATCH /settings
 * Updates acceptingOrders, autoAccept, taxPercent, showPricesToCustomer
 */
settingsRouter.patch('/', async (req: Request, res: Response) => {
  try {
    const restaurantId = req.user!.restaurantId;
    const input = updateSettingsSchema.parse(req.body);

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      return res.status(404).json({
        status: 'error',
        message: 'Restaurant not found',
      });
    }

    const currentSettings = restaurantSettingsSchema.parse(restaurant.settings);
    const updatedSettings = {
      ...currentSettings,
      ...input,
    };

    // Save to database
    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        settings: updatedSettings,
      },
    });

    return res.status(200).json({
      status: 'success',
      message: 'Restaurant settings updated successfully',
      data: updatedSettings,
    });
  } catch (err: unknown) {
    if (err instanceof ZodError) {
      return res.status(400).json({
        status: 'error',
        code: 'VALIDATION_ERROR',
        message: err.issues.map((i) => i.message).join(', '),
      });
    }

    return res.status(500).json({
      status: 'error',
      message: 'Failed to update restaurant settings',
    });
  }
});
