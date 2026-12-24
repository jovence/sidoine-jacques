import { type CanActivate, type ExecutionContext, HttpException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

/** At most `max` calls per address in `minutes`. Kept in memory, so each copy of the API counts for itself. */
export const Limit = (max: number, minutes: number) => SetMetadata('limit', { max, ms: minutes * 60_000 });

export class Counter {
  private readonly seen = new Map<string, { n: number; until: number }>();
  /** Seconds to wait, or 0 when the call may go on. */
  hit(key: string, max: number, ms: number, now = Date.now()): number {
    if (this.seen.size > 10_000) for (const [k, v] of this.seen) if (v.until <= now) this.seen.delete(k);
    const v = this.seen.get(key);
    if (!v || v.until <= now) { this.seen.set(key, { n: 1, until: now + ms }); return 0; }
    v.n += 1;
    return v.n > max ? Math.ceil((v.until - now) / 1000) : 0;
  }
  forget(key: string) { this.seen.delete(key); }
}

@Injectable()
export class LimitGuard implements CanActivate {
  private readonly counter = new Counter();
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const rule = this.reflector.get<{ max: number; ms: number } | undefined>('limit', context.getHandler());
    if (!rule) return true;
    const http = context.switchToHttp();
    const wait = this.counter.hit(`${context.getClass().name}.${context.getHandler().name} ${http.getRequest<Request>().ip}`, rule.max, rule.ms);
    if (!wait) return true;
    http.getResponse<Response>().setHeader('Retry-After', wait);
    throw new HttpException('Too many requests', 429);
  }
}
