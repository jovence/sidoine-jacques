import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { CONFIG, type Config, NKUL_URL } from './config.js';
import { Db, type Query } from './db.js';
import { type Decision, notice } from './notice-texts.js';

const EVERY = 5_000, TIMEOUT = 10_000, ATTEMPTS = 8, HOUR = 3_600_000;
/** No Cameroonian number starts with 600: the browser tests use these, also against the real site, so nothing is sent to them. */
const TEST_NUMBER = /^\+237600\d{6}$/;
const LEASE_SECONDS = 60; // well beyond TIMEOUT: a message whose sender died is taken again after this
const WAIT_MINUTES = [1, 5, 30, 120, 360]; // the last one repeats
const REFUSED_WAIT = 15 * 60; // a refused key: once it is corrected the messages leave within a quarter of an hour
const RETRY = new Set(['number_disconnected', 'daily_limit_reached', 'rate_limited', 'unavailable', 'internal']);

/** A wrong or expired key is ours to fix, so these messages are never given up. */
const REFUSED: Record<number, string> = { 401: 'unauthorized', 403: 'forbidden' };

interface Due { id: string; guest_id: string; kind: Decision; phone: string; body: string; attempts: number; stale: boolean; name: string; guests: number; lang: 'fr' | 'en'; }
type Outcome = { id: string | null } | { error: string; retry: boolean; refused?: boolean; after?: number };

/**
 * Sends the queued WhatsApp messages through NKUL, one per tick: WhatsApp restricts numbers that send in bursts.
 * Without a key nothing runs and the messages wait.
 */
@Injectable()
export class NkulService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger('Nkul');
  private readonly url: string;
  private readonly key: string;
  private readonly every: number;
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  private last = 0;
  private warned = 0;
  private readonly site: string;
  private stopped = false;

  constructor(private readonly db: Db, @Inject(CONFIG) config: Config) {
    this.url = config.nkulUrl || NKUL_URL;
    this.key = config.nkulKey ?? '';
    this.every = config.nkulEveryMs ?? EVERY;
    this.site = config.publicOrigin;
  }

  onApplicationBootstrap() {
    if (!this.key) { this.log.warn('WhatsApp messages stay queued: NKUL_API_KEY is not set'); return; }
    if (this.every) this.timer = setInterval(() => this.kick(), this.every).unref();
  }

  /** Waits for a message on its way, so that the database is not closed under it. */
  async onModuleDestroy() {
    this.stopped = true;
    clearInterval(this.timer);
    await this.running;
  }

  /** Sends now, without making the caller wait, unless a message left a moment ago: the timer then takes it. */
  kick(): void {
    if (this.every && Date.now() - this.last >= this.every * 0.9) void this.tick();
  }

  /** Sends at most one message that is due. Never throws. */
  tick(): Promise<void> {
    if (!this.key || this.stopped) return Promise.resolve();
    this.running ??= this.one()
      .catch((e: Error) => this.log.error(`could not work on the queue: ${e.message}`))
      .finally(() => { this.running = undefined; });
    return this.running;
  }

  /** Claims in one short transaction, calls NKUL with nothing locked, then writes the result. */
  private async one() {
    const due = await this.db.transaction((query) => this.claim(query));
    if (!due) return;
    this.last = Date.now();
    await this.save(due, await this.send(due));
  }

  /** Pushing "next_try" ahead keeps other ticks and other copies of the API away while the message is on its way. */
  private async claim(query: Query): Promise<Due | undefined> {
    for (;;) {
      // Stale: the couple or the guest changed their mind, or the number changed, or a newer message replaced this one.
      const [due] = await query<Due>(`
        select n.id, n.guest_id, n.kind, n.phone, n.body, n.attempts, g.name, g.guests, g.lang,
               (n.kind <> g.status or n.phone is distinct from g.phone
                or exists (select 1 from notifications m where m.guest_id = n.guest_id and m.id > n.id)) as stale
        from notifications n join guests g on g.id = n.guest_id
        where n.state = 'queued' and n.next_try <= now()
        order by n.next_try, n.id limit 1
        for update of n skip locked`);
      if (!due) return;
      if (due.stale) {
        await query(`update notifications set state = 'failed', last_error = 'superseded' where id = $1`, [due.id]);
        continue;
      }
      // Written from fresh data the first time only: NKUL refuses other words under the same idempotency key.
      // The attempt is counted here, so that the words stay frozen even if this process dies during the call.
      const body = due.attempts ? due.body : notice(due.kind, due, this.site);
      await query('update notifications set body = $2, attempts = attempts + 1, next_try = now() + make_interval(secs => $3) where id = $1', [due.id, body, LEASE_SECONDS]);
      return { ...due, body, attempts: due.attempts + 1 };
    }
  }

  /** A guest deleted in the meantime took the message along: these then change nothing. */
  private async save(due: Due, out: Outcome) {
    if (!('error' in out)) {
      await this.db.query(`update notifications set state = 'sent', sent_at = now(), nkul_id = $2, last_error = null where id = $1`, [due.id, out.id]);
      return;
    }
    const again = out.refused || (out.retry && due.attempts < ATTEMPTS);
    const backoff = WAIT_MINUTES[Math.min(due.attempts, WAIT_MINUTES.length) - 1] * 60;
    const seconds = out.refused ? Math.min(backoff, REFUSED_WAIT) : Math.max(backoff, out.after ?? 0);
    await this.db.query(`update notifications set state = $2, last_error = $3, next_try = now() + make_interval(secs => $4) where id = $1 and state = 'queued'`,
      [due.id, again ? 'queued' : 'failed', out.error, again ? seconds : 0]);
    if (!out.refused) this.log.warn(`message ${due.id} not sent (${out.error}), ${again ? 'will try again' : 'given up'}`);
    else if (Date.now() - this.warned >= HOUR) {
      this.warned = Date.now();
      this.log.warn(`NKUL refuses the key (${out.error}): messages wait, check NKUL_API_KEY`);
    }
  }

  /** Only a short code comes back from a failure: never the key, never what NKUL answered. */
  private async send({ id, guest_id, phone, body }: Due): Promise<Outcome> {
    if (TEST_NUMBER.test(phone)) return { id: null };
    try {
      const res = await fetch(`${this.url}/messages`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.key}`, 'content-type': 'application/json', 'idempotency-key': `sj-${guest_id}-${id}` },
        body: JSON.stringify({ to: phone.replace('+', ''), text: body }),
        redirect: 'error', // the key goes nowhere else
        signal: AbortSignal.timeout(TIMEOUT),
      });
      const reply = await res.json().catch(() => null) as { id?: unknown; error?: { code?: unknown } } | null;
      if (res.ok) return { id: typeof reply?.id === 'string' ? reply.id : null };
      if (REFUSED[res.status]) return { error: REFUSED[res.status], retry: true, refused: true };
      const given = reply?.error?.code;
      const code = typeof given === 'string' && /^[a-z_]{1,40}$/.test(given) ? given : `http_${res.status}`;
      const after = Number(res.headers.get('retry-after'));
      return { error: code, retry: res.status === 429 || res.status >= 500 || RETRY.has(code), after: after > 0 ? Math.min(after, 86_400) : undefined };
    } catch (e) {
      return { error: (e as Error).name === 'TimeoutError' ? 'timeout' : 'network', retry: true };
    }
  }
}
