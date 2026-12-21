import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { Env } from '../../config/env';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Second-layer CSRF defense on mutating requests (Section 2, p.7):
 * Whenever a browser sends an Origin header on POST/PATCH/PUT/DELETE, require it to match CORS_ORIGINS.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowedOrigins: Set<string>;

  constructor(config: ConfigService<Env, true>) {
    this.allowedOrigins = new Set(
      config
        .get('CORS_ORIGINS', { infer: true })
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean),
    );
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) return true;

    const originHeader = req.headers.origin;
    if (!originHeader) return true;

    const normalized = originHeader.trim().replace(/\/+$/, '');
    if (!this.allowedOrigins.has(normalized)) {
      throw new ForbiddenException(`Cross-origin write rejected (${normalized})`);
    }
    return true;
  }
}
