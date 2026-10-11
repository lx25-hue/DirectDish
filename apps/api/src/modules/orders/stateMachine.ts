import { OrderStatus, Role, OrderCancelledBy } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { emitOrderUpdated } from '../../realtime/socket';

export class IllegalTransitionError extends Error {
  constructor(public fromStatus: OrderStatus, public toStatus: OrderStatus, message?: string) {
    super(message || `Cannot transition order from status '${fromStatus}' to '${toStatus}'`);
    this.name = 'IllegalTransitionError';
  }
}

export class UnauthorizedTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnauthorizedTransitionError';
  }
}

export class InvalidReasonError extends Error {
  constructor(message = 'A reason is required when rejecting or cancelling an order') {
    super(message);
    this.name = 'InvalidReasonError';
  }
}

export class OrderNotFoundError extends Error {
  constructor(orderId: string) {
    super(`Order '${orderId}' not found`);
    this.name = 'OrderNotFoundError';
  }
}

export type StaffActor = {
  type: 'STAFF';
  userId: string;
  role: Role;
  restaurantId: string;
};

export type CustomerActor = {
  type: 'CUSTOMER';
  accessToken: string;
};

export type TransitionActor = StaffActor | CustomerActor;

export interface TransitionOptions {
  reason?: string;
}

/**
 * Explicit Valid Transitions Map
 *
 * NEW -> ACCEPTED, REJECTED, CANCELLED
 * ACCEPTED -> PREPARING, CANCELLED
 * PREPARING -> READY, CANCELLED
 * READY -> SERVED
 * SERVED, REJECTED, CANCELLED are final (no transitions allowed)
 */
export const VALID_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  [OrderStatus.NEW]: [OrderStatus.ACCEPTED, OrderStatus.REJECTED, OrderStatus.CANCELLED],
  [OrderStatus.ACCEPTED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.SERVED],
  [OrderStatus.SERVED]: [],
  [OrderStatus.REJECTED]: [],
  [OrderStatus.CANCELLED]: [],
} as const;

/**
 * Checks whether an actor is authorized to perform the requested status transition.
 */
export function validateTransitionPermissions(
  fromStatus: OrderStatus,
  toStatus: OrderStatus,
  actor: TransitionActor,
  options?: TransitionOptions
): void {
  // 1. Check if the transition is in the explicit transition map
  const allowedNextStatuses = VALID_TRANSITIONS[fromStatus];
  if (!allowedNextStatuses || !allowedNextStatuses.includes(toStatus)) {
    throw new IllegalTransitionError(
      fromStatus,
      toStatus,
      `Transition from '${fromStatus}' to '${toStatus}' is invalid or illegal. Status '${fromStatus}' is ${
        allowedNextStatuses.length === 0 ? 'final' : `only permitted to move to [${allowedNextStatuses.join(', ')}]`
      }.`
    );
  }

  // 2. Validate Customer Rules
  if (actor.type === 'CUSTOMER') {
    // A customer may cancel only while status is NEW, using the order accessToken
    if (fromStatus !== OrderStatus.NEW || toStatus !== OrderStatus.CANCELLED) {
      throw new UnauthorizedTransitionError(
        `Customers are only authorized to cancel orders in 'NEW' status. Attempted: ${fromStatus} -> ${toStatus}`
      );
    }
    return;
  }

  // 3. Validate Staff Role Permissions
  const { role } = actor;

  // Kitchen role: may ONLY do ACCEPTED -> PREPARING -> READY
  if (role === Role.KITCHEN) {
    const isKitchenAllowed =
      (fromStatus === OrderStatus.ACCEPTED && toStatus === OrderStatus.PREPARING) ||
      (fromStatus === OrderStatus.PREPARING && toStatus === OrderStatus.READY);

    if (!isKitchenAllowed) {
      throw new UnauthorizedTransitionError(
        `Kitchen staff may only transition ACCEPTED -> PREPARING -> READY. Attempted: ${fromStatus} -> ${toStatus}`
      );
    }
    return;
  }

  // Cancellation rules for staff:
  // - From NEW: staff (WAITER, MANAGER, ADMIN) can cancel
  // - From ACCEPTED or PREPARING: manager/owner only (MANAGER, ADMIN)
  if (toStatus === OrderStatus.CANCELLED) {
    if (fromStatus === OrderStatus.ACCEPTED || fromStatus === OrderStatus.PREPARING) {
      if (role !== Role.MANAGER && role !== Role.ADMIN) {
        throw new UnauthorizedTransitionError(
          `Only managers or administrators may cancel orders in '${fromStatus}' status.`
        );
      }
    }
  }

  // 4. Validate Reason requirement:
  // A REJECTED or staff-CANCELLED order requires a non-empty reason
  if (toStatus === OrderStatus.REJECTED || toStatus === OrderStatus.CANCELLED) {
    if (!options?.reason || options.reason.trim().length === 0) {
      throw new InvalidReasonError(
        `A valid reason is required when ${toStatus.toLowerCase()} an order.`
      );
    }
  }
}

/**
 * Executes an order status transition with row locking (SELECT ... FOR UPDATE),
 * role authorization, and audit logging within a database transaction.
 */
export async function transition(
  orderId: string,
  toStatus: OrderStatus,
  actor: TransitionActor,
  options?: TransitionOptions
) {
  const result = await prisma.$transaction(async (tx) => {
    // 1. Lock the order row using raw SQL for concurrency safety (SELECT ... FOR UPDATE)
    const lockedRows = await tx.$queryRaw<Array<{
      id: string;
      restaurantId: string;
      sessionId: string;
      status: OrderStatus;
      accessToken: string;
    }>>`SELECT "id", "restaurantId", "sessionId", "status", "accessToken" FROM "orders" WHERE "id" = ${orderId} FOR UPDATE`;

    if (!lockedRows || lockedRows.length === 0) {
      throw new OrderNotFoundError(orderId);
    }

    const currentOrder = lockedRows[0];

    // 2. Validate tenant / access ownership
    if (actor.type === 'STAFF') {
      if (currentOrder.restaurantId !== actor.restaurantId) {
        throw new UnauthorizedTransitionError(
          `Staff is not authorized to modify orders belonging to another restaurant.`
        );
      }
    } else {
      if (currentOrder.accessToken !== actor.accessToken) {
        throw new UnauthorizedTransitionError(`Invalid order access token.`);
      }
    }

    // 3. Validate state machine transitions and role authorization
    validateTransitionPermissions(currentOrder.status, toStatus, actor, options);

    // 4. Prepare update payload
    const updateData: {
      status: OrderStatus;
      rejectReason?: string | null;
      cancelledBy?: OrderCancelledBy | null;
    } = {
      status: toStatus,
    };

    if (toStatus === OrderStatus.REJECTED) {
      updateData.rejectReason = options?.reason?.trim() || null;
    } else if (toStatus === OrderStatus.CANCELLED) {
      updateData.cancelledBy =
        actor.type === 'CUSTOMER' ? OrderCancelledBy.CUSTOMER : OrderCancelledBy.STAFF;
      updateData.rejectReason = options?.reason?.trim() || null;
    }

    // 5. Update the order
    const updatedOrder = await tx.order.update({
      where: { id: orderId },
      data: updateData,
      include: {
        items: true,
        table: true,
      },
    });

    // 6. Record OrderStatusLog audit row
    const changedBy = actor.type === 'STAFF' ? actor.userId : 'CUSTOMER';
    await tx.orderStatusLog.create({
      data: {
        orderId,
        fromStatus: currentOrder.status,
        toStatus,
        changedBy,
        reason: options?.reason?.trim() || null,
      },
    });

    return {
      order: updatedOrder,
      restaurantId: currentOrder.restaurantId,
      sessionId: currentOrder.sessionId,
    };
  });

  // Realtime: Emit order.updated to staff and customers
  emitOrderUpdated(result.restaurantId, result.sessionId, result.order);

  return result.order;
}
