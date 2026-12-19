export type UserRole = 'guest' | 'customer' | 'admin';
export type AccountRole = 'customer' | 'admin';

export type PermissionAction =
  | 'public_content:read'
  | 'reservation:create'
  | 'reservation:read_own'
  | 'reservation:cancel_own'
  | 'profile:read_own'
  | 'profile:update_own'
  | 'admin:access'
  | 'reservation:manage_all'
  | 'menu:manage'
  | 'gallery:manage'
  | 'faq:manage'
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
    'profile:read_own',
    'profile:update_own',
  ]),
  admin: new Set<PermissionAction>([
    'public_content:read',
    'reservation:create',
    'reservation:read_own',
    'reservation:cancel_own',
    'profile:read_own',
    'profile:update_own',
    'admin:access',
    'reservation:manage_all',
    'menu:manage',
    'gallery:manage',
    'faq:manage',
    'settings:manage',
    'users:manage',
    'audit:read',
  ]),
};

export function hasPermission(role: UserRole | null | undefined, action: PermissionAction): boolean {
  const effectiveRole: UserRole = role === 'admin' || role === 'customer' ? role : 'guest';
  return PERMISSION_MATRIX[effectiveRole].has(action);
}

export function canAccessReservation(
  actor: { id: string; role: AccountRole } | null,
  reservationOwnerId: string | null,
): boolean {
  if (!actor) return false;
  if (actor.role === 'admin') return true;
  return reservationOwnerId !== null && reservationOwnerId === actor.id;
}
