import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ErrorCode } from '../errors/app-error';

/**
 * Renders every thrown error into the standard failure envelope:
 * { request_id, success:false, data:null, error:{code,message,details}, server_time }
 * Never leaks stack traces or internal details to clients.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { requestId?: string }>();
    const requestId = req.requestId ?? 'req_unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: string = ErrorCode.INTERNAL;
    let message = 'Internal server error';
    let details: Record<string, unknown> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
        code = mapStatusToCode(status);
      } else if (typeof body === 'object' && body !== null) {
        const b = body as Record<string, unknown>;
        code = (b.code as string) ?? mapStatusToCode(status);
        // class-validator returns message as string[] — surface as validation error
        if (Array.isArray(b.message)) {
          code = ErrorCode.VALIDATION_ERROR;
          message = 'Validation failed';
          details = { fields: b.message };
        } else {
          message = (b.message as string) ?? mapStatusToCode(status);
          details = b.details as Record<string, unknown> | undefined;
        }
      }
    }

    if (status >= 500) {
      this.logger.error(
        `[${requestId}] ${req.method} ${req.url} -> ${status} ${code}: ${
          exception instanceof Error ? exception.stack : String(exception)
        }`,
      );
    } else {
      this.logger.warn(`[${requestId}] ${req.method} ${req.url} -> ${status} ${code}`);
    }

    res.status(status).json({
      request_id: requestId,
      success: false,
      data: null,
      error: { code, message, details: details ?? {} },
      server_time: new Date().toISOString(),
    });
  }
}

function mapStatusToCode(status: number): string {
  switch (status) {
    case HttpStatus.UNAUTHORIZED:
      return ErrorCode.UNAUTHORIZED;
    case HttpStatus.FORBIDDEN:
      return ErrorCode.FORBIDDEN;
    case HttpStatus.NOT_FOUND:
      return ErrorCode.NOT_FOUND;
    case HttpStatus.CONFLICT:
      return ErrorCode.CONFLICT;
    case HttpStatus.TOO_MANY_REQUESTS:
      return ErrorCode.RATE_LIMITED;
    case HttpStatus.BAD_REQUEST:
      return ErrorCode.VALIDATION_ERROR;
    default:
      return ErrorCode.INTERNAL;
  }
}
