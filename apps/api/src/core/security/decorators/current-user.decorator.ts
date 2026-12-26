import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Role } from '@agahani/shared';

export interface AuthUser {
  id: string;
  role: Role;
  name: string;
  email: string;
  /** This sign-in on this device (Session.familyId). */
  sessionId: string;
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user as AuthUser;
});
