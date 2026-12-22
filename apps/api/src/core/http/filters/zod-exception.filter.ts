import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { ZodValidationException } from 'nestjs-zod';
import type { ZodError } from 'zod';
import type { Response } from 'express';

/** Shapes validation errors as { message, errors: [{ path, message }] } so the dashboard can map them to fields. */
@Catch(ZodValidationException)
export class ZodExceptionFilter implements ExceptionFilter {
  catch(exception: ZodValidationException, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const zodError = exception.getZodError() as ZodError;
    const errors = zodError.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    res.status(HttpStatus.BAD_REQUEST).json({
      statusCode: HttpStatus.BAD_REQUEST,
      message: errors[0]
        ? `${errors[0].path ? `${errors[0].path}: ` : ''}${errors[0].message}`
        : 'Validation failed',
      errors,
    });
  }
}
