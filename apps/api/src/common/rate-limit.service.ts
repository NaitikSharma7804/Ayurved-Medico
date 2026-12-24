import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Sliding-window rate limiter. Uses in-memory store for single-node dev/test;
 * wire to Redis INCR/PEXPIRE in multi-instance production.
 */
@Injectable()
export class RateLimitService {
  private readonly buckets = new Map<string, Bucket>();

  check(key: string, limit: number, windowSeconds: number): void {
    const now = Date.now();
    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
      return;
    }
    if (existing.count >= limit) {
      throw new HttpException(
        { statusCode: 429, code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    existing.count += 1;
  }

  reset(): void {
    this.buckets.clear();
  }
}
