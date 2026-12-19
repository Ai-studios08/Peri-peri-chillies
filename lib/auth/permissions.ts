export type UserRole = 'guest' | 'customer' | 'staff' | 'admin';
export type AccountRole = 'customer' | 'staff' | 'admin';

export type PermissionAction =
  | 'public_content:read'
  | 'reservation:create'
  | 'reservation:read_own'
  | 'reservation:cancel_own'
  | 'reservation:reschedule_own'
  | 'profile:read_own'
  | 'profile:update_own'
  | 'admin:access'
  | 'reservation:manage_all'
  | 'tables:manage'
  | 'schedule:manage'
  | 'notifications:manage'
  | 'menu:manage'
  | 'gallery:manage'
  | 'media:manage'
  | 'faq:manage'
  | 'content:manage'
  | 'settings:manage'
  | 'users:manage'
  | 'audit:read';

export const PERMISSION_MATRIX: Readonly<Record<UserRole, ReadonlySet<PermissionAction>>> = {
  guest: new Set<PermissionAction>([
    'public_content:read',
    'reservation:create',
  ]),
  customer: new Set<PermissionAction>([
    'public_content:read',
    'reservation:create',
    'reservation:read_own',
    'reservation:cancel_own',
    'reservation:reschedule_own',
    'profile:read_own',
    'profile:update_own',
  ]),
  staff: new Set<PermissionAction>([
    'public_content:read',
    'reservation:create',
    'reservation:read_own',
    'reservation:cancel_own',
    'reservation:reschedule_own',
    'profile:read_own',
    'profile:update_own',
    'admin:access',
    'reservation:manage_all',
    'tables:manage',
    'schedule:manage',
  ]),
  admin: new Set<PermissionAction>([
    'public_content:read',
    'reservation:create',
    'reservation:read_own',
    'reservation:cancel_own',
    'reservation:reschedule_own',
    'profile:read_own',
    'profile:update_own',
    'admin:access',
    'reservation:manage_all',
    'tables:manage',
    'schedule:manage',
    'notifications:manage',
    'menu:manage',
    'gallery:manage',
    'media:manage',
    'faq:manage',
    'content:manage',
    'settings:manage',
    'users:manage',
    'audit:read',
  ]),
};

export function isAccountRole(value: string): value is AccountRole {
  return value === 'customer' || value === 'staff' || value === 'admin';
}

export function hasPermission(
  role: UserRole | null | undefined,
  action: PermissionAction,
): boolean {
  const effectiveRole: UserRole =
    role === 'admin' || role === 'staff' || role === 'customer' ? role : 'guest';
  return PERMISSION_MATRIX[effectiveRole].has(action);
}

export function canAccessReservation(
  actor: { id: string; role: AccountRole } | null,
  reservationOwnerId: string | null,
): boolean {
  if (!actor) return false;
  if (actor.role === 'admin' || actor.role === 'staff') return true;
  return reservationOwnerId !== null && reservationOwnerId === actor.id;
}
