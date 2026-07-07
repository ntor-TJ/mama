import { Injectable } from '@nestjs/common';
import { AppError } from '../../common/errors/app-error';
import { RedisService } from './redis.service';

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
}

/**
 * Fixed-window rate limiter backed by Redis. Used for OTP requests, auth,
 * share events, and event ingestion (dev guideline: rate-limit these paths).
 */
@Injectable()
export class RateLimitService {
  constructor(private readonly redis: RedisService) {}

  async hit(bucket: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const key = `rl:${bucket}`;
    const count = await this.redis.incrWithTtl(key, windowSeconds);
    const ttl = await this.redis.ttl(key);
    return {
      allowed: count <= limit,
      count,
      limit,
      retryAfterSeconds: ttl > 0 ? ttl : windowSeconds,
    };
  }

  /** Throws AppError.rateLimited if the bucket is over the limit. */
  async enforce(bucket: string, limit: number, windowSeconds: number): Promise<void> {
    const r = await this.hit(bucket, limit, windowSeconds);
    if (!r.allowed) {
      throw AppError.rateLimited('Too many requests, please slow down', {
        retry_after_seconds: r.retryAfterSeconds,
        limit,
      });
    }
  }
}
