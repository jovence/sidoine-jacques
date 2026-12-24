import { type CanActivate, type ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { CONFIG, type Config } from '../config.js';

const DAYS = 30;
const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

/** The session is a signed date in a cookie that scripts cannot read. A new password or secret ends every session. */
@Injectable()
export class Session {
  private readonly key: Buffer;
  private readonly secure: boolean;
  private readonly cookie: string;

  constructor(@Inject(CONFIG) private readonly config: Config) {
    this.key = createHmac('sha256', config.sessionSecret).update(config.couplePassword).digest();
    this.secure = config.publicOrigin.startsWith('https:');
    this.cookie = this.secure ? '__Host-couple' : 'couple';
  }

  private sign(text: string | number) { return createHmac('sha256', this.key).update(String(text)).digest(); }

  rightPassword(password: string) { return same(this.sign(password), this.sign(this.config.couplePassword)); }

  open(res: Response, now = Date.now()) {
    const until = now + DAYS * 86_400_000;
    res.cookie(this.cookie, `${until}.${this.sign(until).toString('base64url')}`, { ...this.options(), maxAge: DAYS * 86_400_000 });
  }

  close(res: Response) { res.clearCookie(this.cookie, this.options()); }

  isOpen(req: Request, now = Date.now()): boolean {
    const raw = (req.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(this.cookie + '='))?.slice(this.cookie.length + 1);
    const [until, mark] = (raw ?? '').split('.');
    return !!mark && same(Buffer.from(mark, 'base64url'), this.sign(until)) && Number(until) > now;
  }

  private options() { return { httpOnly: true, secure: this.secure, sameSite: 'strict' as const, path: '/' }; }
}

@Injectable()
export class CoupleGuard implements CanActivate {
  constructor(private readonly session: Session) {}
  canActivate(context: ExecutionContext) {
    if (!this.session.isOpen(context.switchToHttp().getRequest<Request>())) throw new UnauthorizedException();
    return true;
  }
}
