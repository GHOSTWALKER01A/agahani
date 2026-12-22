import { SetMetadata } from '@nestjs/common';
import type { Role } from '@agahani/shared';

export const ROLES_KEY = 'roles';
/** Restricts a route to the given roles. SUPER_ADMIN always passes. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Everyone who can change data (VIEWER is read-only). */
export const WRITERS: Role[] = ['ADMIN', 'FIELD_OFFICER'];
export const ADMINS: Role[] = ['ADMIN'];
