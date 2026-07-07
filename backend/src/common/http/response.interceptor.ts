import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Request } from 'express';

export interface ApiEnvelope<T> {
  request_id: string;
  success: boolean;
  data: T | null;
  error: null;
  server_time: string;
}

/**
 * Wraps every successful response in the standard Mama envelope
 * (docs/api-contract.md). `request_id` is attached by RequestIdMiddleware.
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiEnvelope<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiEnvelope<T>> {
    const req = context.switchToHttp().getRequest<Request & { requestId?: string }>();
    const requestId = req.requestId ?? 'req_unknown';
    return next.handle().pipe(
      map((data) => ({
        request_id: requestId,
        success: true,
        data: data ?? null,
        error: null,
        server_time: new Date().toISOString(),
      })),
    );
  }
}
