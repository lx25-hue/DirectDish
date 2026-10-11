import { Router, Request, Response } from 'express';
import { requireAuth } from '../../middleware/auth';
import { prisma } from '../../config/prisma';
import { SessionClosedBy } from '@prisma/client';
import { emitSessionUpdated } from '../../realtime/socket';

export const sessionsRouter = Router();

// All session endpoints require authentication
sessionsRouter.use(requireAuth);

/**
 * POST /sessions/:id/close
 * Staff marks "customer left / table cleared"
 */
sessionsRouter.post('/:id/close', async (req: Request, res: Response) => {
  try {
    const restaurantId = req.user!.restaurantId;
    const { id } = req.params;

    const session = await prisma.tableSession.findFirst({
      where: {
        id,
        restaurantId,
      },
      include: {
        table: true,
      },
    });

    if (!session) {
      return res.status(404).json({
        status: 'error',
        message: 'Table session not found for this restaurant',
      });
    }

    if (session.status === 'CLOSED') {
      return res.status(200).json({
        status: 'success',
        message: 'Table session is already closed',
        data: session,
      });
    }

    const updatedSession = await prisma.tableSession.update({
      where: { id: session.id },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closedBy: SessionClosedBy.STAFF,
      },
      include: {
        table: true,
      },
    });

    // Realtime: Emit session.updated to staff
    emitSessionUpdated(restaurantId, updatedSession);

    return res.status(200).json({
      status: 'success',
      message: `Table #${session.table.tableNumber} session closed by staff`,
      data: updatedSession,
    });
  } catch (err: unknown) {
    console.error('Error closing session:', err);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to close table session',
    });
  }
});
