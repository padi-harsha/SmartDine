import type { OrderStatus } from '../models/Order.js';
import type { UserRole } from '../models/User.js';

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Accepted', 'Rejected', 'Cancelled'],
  Accepted: ['Preparing', 'Cancelled', 'Rejected'],
  Preparing: ['Ready', 'Cancelled'],
  Ready: ['Served', 'Completed'],
  Served: ['Completed'],
  Completed: [],
  Rejected: [],
  Cancelled: [],
};

const ROLE_STATUS_PERMISSIONS: Record<OrderStatus, UserRole[]> = {
  Pending: ['admin', 'manager'],
  Accepted: ['admin', 'manager', 'kitchen'],
  Preparing: ['admin', 'manager', 'kitchen'],
  Ready: ['admin', 'manager', 'kitchen'],
  Served: ['admin', 'manager', 'waiter'],
  Completed: ['admin', 'manager', 'waiter'],
  Rejected: ['admin', 'manager', 'kitchen'],
  Cancelled: ['admin', 'manager', 'kitchen', 'waiter'],
};

export function canTransitionOrderStatus(
  fromStatus: OrderStatus,
  toStatus: OrderStatus,
  role: UserRole
): { allowed: boolean; reason?: string } {
  if (fromStatus === toStatus) {
    return { allowed: false, reason: `Order is already in "${toStatus}" status` };
  }

  const nextStates = ALLOWED_TRANSITIONS[fromStatus] || [];
  if (!nextStates.includes(toStatus)) {
    return {
      allowed: false,
      reason: `Cannot transition order from "${fromStatus}" to "${toStatus}"`,
    };
  }

  const allowedRoles = ROLE_STATUS_PERMISSIONS[toStatus] || [];
  if (!allowedRoles.includes(role)) {
    return {
      allowed: false,
      reason: `Role "${role}" is not authorized to move order to "${toStatus}"`,
    };
  }

  return { allowed: true };
}
