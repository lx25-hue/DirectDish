import assert from 'assert';
import { OrderStatus, Role } from '@prisma/client';
import {
  validateTransitionPermissions,
  VALID_TRANSITIONS,
  IllegalTransitionError,
  UnauthorizedTransitionError,
  InvalidReasonError,
  StaffActor,
  CustomerActor,
} from '../../src/modules/orders/stateMachine';

export function runStateMachineUnitTests() {
  console.log('🧪 [Unit] Testing Order State Machine (Transitions & Roles)...');

  const adminActor: StaffActor = {
    type: 'STAFF',
    userId: 'usr-admin',
    role: Role.ADMIN,
    restaurantId: 'rest-1',
  };

  const managerActor: StaffActor = {
    type: 'STAFF',
    userId: 'usr-mgr',
    role: Role.MANAGER,
    restaurantId: 'rest-1',
  };

  const waiterActor: StaffActor = {
    type: 'STAFF',
    userId: 'usr-waiter',
    role: Role.WAITER,
    restaurantId: 'rest-1',
  };

  const kitchenActor: StaffActor = {
    type: 'STAFF',
    userId: 'usr-kitchen',
    role: Role.KITCHEN,
    restaurantId: 'rest-1',
  };

  const customerActor: CustomerActor = {
    type: 'CUSTOMER',
    accessToken: 'customer-token-1234567890',
  };

  // ------------------------------------------------------------------------
  // PART 1: Every Allowed Transition
  // ------------------------------------------------------------------------
  console.log('  Testing Allowed Transitions:');

  // 1. NEW -> ACCEPTED (Staff)
  assert.doesNotThrow(() => {
    validateTransitionPermissions(OrderStatus.NEW, OrderStatus.ACCEPTED, waiterActor);
  }, 'Staff should be allowed to accept NEW orders');
  console.log('    ✓ NEW -> ACCEPTED allowed for staff');

  // 2. NEW -> REJECTED (Staff with reason)
  assert.doesNotThrow(() => {
    validateTransitionPermissions(OrderStatus.NEW, OrderStatus.REJECTED, waiterActor, {
      reason: 'Out of ingredients',
    });
  }, 'Staff should be allowed to reject NEW orders with reason');
  console.log('    ✓ NEW -> REJECTED allowed with reason');

  // 3. NEW -> CANCELLED (Customer)
  assert.doesNotThrow(() => {
    validateTransitionPermissions(OrderStatus.NEW, OrderStatus.CANCELLED, customerActor);
  }, 'Customer should be allowed to cancel NEW orders');
  console.log('    ✓ NEW -> CANCELLED allowed for customer');

  // 4. NEW -> CANCELLED (Staff with reason)
  assert.doesNotThrow(() => {
    validateTransitionPermissions(OrderStatus.NEW, OrderStatus.CANCELLED, waiterActor, {
      reason: 'Customer requested cancellation',
    });
  }, 'Staff should be allowed to cancel NEW orders with reason');
  console.log('    ✓ NEW -> CANCELLED allowed for staff with reason');

  // 5. ACCEPTED -> PREPARING (Staff & Kitchen)
  assert.doesNotThrow(() => {
    validateTransitionPermissions(OrderStatus.ACCEPTED, OrderStatus.PREPARING, kitchenActor);
  }, 'Kitchen should be allowed to move ACCEPTED to PREPARING');
  console.log('    ✓ ACCEPTED -> PREPARING allowed for kitchen');

  // 6. ACCEPTED -> CANCELLED (Manager with reason)
  assert.doesNotThrow(() => {
    validateTransitionPermissions(OrderStatus.ACCEPTED, OrderStatus.CANCELLED, managerActor, {
      reason: 'Guest had to leave urgently',
    });
  }, 'Manager should be allowed to cancel ACCEPTED orders with reason');
  console.log('    ✓ ACCEPTED -> CANCELLED allowed for manager with reason');

  // 7. PREPARING -> READY (Kitchen & Staff)
  assert.doesNotThrow(() => {
    validateTransitionPermissions(OrderStatus.PREPARING, OrderStatus.READY, kitchenActor);
  }, 'Kitchen should be allowed to move PREPARING to READY');
  console.log('    ✓ PREPARING -> READY allowed for kitchen');

  // 8. PREPARING -> CANCELLED (Admin with reason)
  assert.doesNotThrow(() => {
    validateTransitionPermissions(OrderStatus.PREPARING, OrderStatus.CANCELLED, adminActor, {
      reason: 'Kitchen equipment malfunction',
    });
  }, 'Admin should be allowed to cancel PREPARING orders with reason');
  console.log('    ✓ PREPARING -> CANCELLED allowed for admin with reason');

  // 9. READY -> SERVED (Staff)
  assert.doesNotThrow(() => {
    validateTransitionPermissions(OrderStatus.READY, OrderStatus.SERVED, waiterActor);
  }, 'Staff should be allowed to mark READY orders as SERVED');
  console.log('    ✓ READY -> SERVED allowed for staff');

  // ------------------------------------------------------------------------
  // PART 2: Every Disallowed Transition Across All Statuses
  // ------------------------------------------------------------------------
  console.log('\n  Testing Disallowed State Transitions:');

  const allStatuses = Object.values(OrderStatus);

  for (const from of allStatuses) {
    const validDestinations = VALID_TRANSITIONS[from];
    for (const to of allStatuses) {
      if (!validDestinations.includes(to)) {
        assert.throws(
          () => {
            validateTransitionPermissions(from, to, adminActor, { reason: 'Test reason' });
          },
          (err: any) => err instanceof IllegalTransitionError,
          `Transition from ${from} to ${to} must throw IllegalTransitionError`
        );
      }
    }
  }
  console.log('    ✓ Validated that all invalid (from -> to) pairs strictly throw IllegalTransitionError');

  // ------------------------------------------------------------------------
  // PART 3: Terminal States Cannot Transition to Anything
  // ------------------------------------------------------------------------
  const terminalStatuses = [OrderStatus.SERVED, OrderStatus.REJECTED, OrderStatus.CANCELLED];
  for (const term of terminalStatuses) {
    for (const to of allStatuses) {
      assert.throws(
        () => {
          validateTransitionPermissions(term, to, adminActor, { reason: 'Test reason' });
        },
        (err: any) => err instanceof IllegalTransitionError
      );
    }
  }
  console.log('    ✓ Terminal states (SERVED, REJECTED, CANCELLED) cannot transition to any status');

  // ------------------------------------------------------------------------
  // PART 4: Role Permissions Checks
  // ------------------------------------------------------------------------
  console.log('\n  Testing Actor & Role Permissions:');

  // Customer cannot transition to anything other than CANCELLED from NEW
  assert.throws(
    () => {
      validateTransitionPermissions(OrderStatus.NEW, OrderStatus.ACCEPTED, customerActor);
    },
    (err: any) => err instanceof UnauthorizedTransitionError,
    'Customer cannot ACCEPT orders'
  );
  console.log('    ✓ Customer cannot accept orders');

  assert.throws(
    () => {
      validateTransitionPermissions(OrderStatus.NEW, OrderStatus.REJECTED, customerActor, { reason: 'Nope' });
    },
    (err: any) => err instanceof UnauthorizedTransitionError,
    'Customer cannot REJECT orders'
  );
  console.log('    ✓ Customer cannot reject orders');

  assert.throws(
    () => {
      validateTransitionPermissions(OrderStatus.ACCEPTED, OrderStatus.CANCELLED, customerActor);
    },
    (err: any) => err instanceof UnauthorizedTransitionError,
    'Customer cannot cancel once order is ACCEPTED'
  );
  console.log('    ✓ Customer cannot cancel orders after they are ACCEPTED');

  // Kitchen cannot accept new orders
  assert.throws(
    () => {
      validateTransitionPermissions(OrderStatus.NEW, OrderStatus.ACCEPTED, kitchenActor);
    },
    (err: any) => err instanceof UnauthorizedTransitionError,
    'Kitchen cannot accept NEW orders'
  );
  console.log('    ✓ Kitchen staff cannot accept NEW orders');

  // Kitchen cannot cancel orders
  assert.throws(
    () => {
      validateTransitionPermissions(OrderStatus.ACCEPTED, OrderStatus.CANCELLED, kitchenActor, { reason: 'Burnt' });
    },
    (err: any) => err instanceof UnauthorizedTransitionError,
    'Kitchen cannot cancel orders'
  );
  console.log('    ✓ Kitchen staff cannot cancel orders');

  // Waiter cannot cancel in-kitchen (ACCEPTED / PREPARING) orders
  assert.throws(
    () => {
      validateTransitionPermissions(OrderStatus.ACCEPTED, OrderStatus.CANCELLED, waiterActor, { reason: 'Changed mind' });
    },
    (err: any) => err instanceof UnauthorizedTransitionError,
    'Waiter cannot cancel ACCEPTED orders'
  );
  console.log('    ✓ Waiter cannot cancel in-kitchen orders (Manager/Admin required)');

  // ------------------------------------------------------------------------
  // PART 5: Reason Validation Checks
  // ------------------------------------------------------------------------
  console.log('\n  Testing Rejection & Cancellation Reason Validation:');

  // REJECTED requires reason
  assert.throws(
    () => {
      validateTransitionPermissions(OrderStatus.NEW, OrderStatus.REJECTED, waiterActor, { reason: '' });
    },
    (err: any) => err instanceof InvalidReasonError,
    'Empty reason on REJECTED must throw InvalidReasonError'
  );
  assert.throws(
    () => {
      validateTransitionPermissions(OrderStatus.NEW, OrderStatus.REJECTED, waiterActor);
    },
    (err: any) => err instanceof InvalidReasonError,
    'Missing reason on REJECTED must throw InvalidReasonError'
  );
  console.log('    ✓ REJECTED strictly enforces non-empty reason');

  // Staff CANCELLED requires reason
  assert.throws(
    () => {
      validateTransitionPermissions(OrderStatus.NEW, OrderStatus.CANCELLED, waiterActor, { reason: '   ' });
    },
    (err: any) => err instanceof InvalidReasonError,
    'Whitespace-only reason on staff CANCELLED must throw InvalidReasonError'
  );
  console.log('    ✓ Staff CANCELLED strictly enforces non-empty reason');

  console.log('\n✅ All Order State Machine Unit Tests Passed (100%)!\n');
}

if (require.main === module) {
  runStateMachineUnitTests();
}
