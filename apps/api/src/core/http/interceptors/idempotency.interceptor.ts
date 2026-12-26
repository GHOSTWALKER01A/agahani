import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { Observable, from, of } from 'rxjs';
import { switchMap, tap } from 'rxjs/operators';
import { PrismaService } from '../../database/prisma.service';
import type { AuthUser } from '../../security/decorators/current-user.decorator';

/**
 * Prevents 2G double-taps from creating duplicate records when clients send `Idempotency-Key`.
 * Scopes keys by authenticated user, route, and request payload digest, capturing the true final
 * HTTP status code (`res.once('finish')`) and skipping non-2xx error responses.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const res = context.switchToHttp().getResponse<Response>();

    if (req.method.toUpperCase() !== 'POST') return next.handle();
    // Sign-in answers set cookies. A replay could not, and would keep the person's details for a day.
    if (/\/auth\//.test(req.path)) return next.handle();
    // Answers about a call hold its secret link and access token, which are never stored.
    if (/\/(contact\/calls|public\/call)(\/|$)/.test(req.path)) return next.handle();
    const rawKey = req.headers['idempotency-key'];
    const key = typeof rawKey === 'string' ? rawKey.trim() : '';
    if (!key || key.length > 120) return next.handle();

    const route = `${req.method}:${req.path}`;
    const bodyDigest = createHash('sha256')
      .update(JSON.stringify(req.body ?? {}))
      .digest('hex')
      .slice(0, 16);
    const scopedKey = `${req.user?.id ?? 'anon'}:${route}:${key}:${bodyDigest}`;

    return from(
      this.prisma
        .retry(() => this.prisma.idempotencyRecord.findUnique({ where: { key: scopedKey } }))
        .catch(() => null),
    ).pipe(
      switchMap((cached) => {
        if (cached && cached.expiresAt > new Date()) {
          res.status(cached.statusCode);
          res.setHeader('X-Idempotent-Replay', 'true');
          return of(cached.responseBody);
        }
        return next.handle().pipe(
          tap((body) => {
            if (body === undefined) return;
            res.once('finish', () => {
              if (res.statusCode < 200 || res.statusCode >= 300) return;
              const expiresAt = new Date(Date.now() + 24 * 3_600_000);
              void this.prisma.idempotencyRecord
                .upsert({
                  where: { key: scopedKey },
                  create: {
                    key: scopedKey,
                    route,
                    userId: req.user?.id,
                    statusCode: res.statusCode,
                    responseBody: body as Prisma.InputJsonValue,
                    expiresAt,
                  },
                  update: {
                    statusCode: res.statusCode,
                    responseBody: body as Prisma.InputJsonValue,
                    expiresAt,
                  },
                })
                .catch(() => undefined);
            });
          }),
        );
      }),
    );
  }
}
