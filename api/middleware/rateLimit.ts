import express from 'express';
import type { ApiResponse } from '../types/index.js';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
  keyGenerator?: (req: express.Request) => string;
}

interface BucketEntry {
  timestamps: number[];
}

/**
 * Lightweight deterministic sliding-window in-memory rate limiter.
 */
export function createRateLimiter(options: RateLimitOptions): express.RequestHandler & { reset: () => void } {
  const buckets = new Map<string, BucketEntry>();
  const { windowMs, max, message = '请求过于频繁，请稍后再试' } = options;

  const middleware = ((req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now();
    const cutoff = now - windowMs;
    const key = options.keyGenerator
      ? options.keyGenerator(req)
      : req.user?.id || req.ip || req.socket.remoteAddress || 'unknown';

    let entry = buckets.get(key);
    if (!entry) {
      entry = { timestamps: [] };
      buckets.set(key, entry);
    }

    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

    if (entry.timestamps.length >= max) {
      const oldest = entry.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        error: 'RATE_LIMITED',
        message,
      } as ApiResponse);
    }

    entry.timestamps.push(now);

    // Opportunistic cleanup to keep memory bounded
    if (buckets.size > 2000) {
      for (const [bucketKey, bucket] of buckets.entries()) {
        if (bucket.timestamps.length === 0 || bucket.timestamps[bucket.timestamps.length - 1] <= cutoff) {
          buckets.delete(bucketKey);
        }
      }
    }

    next();
  }) as express.RequestHandler & { reset: () => void };

  middleware.reset = () => {
    buckets.clear();
  };

  return middleware;
}
