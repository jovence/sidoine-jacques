import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CONFIG, type Config } from './config.js';
import { Db, type Query } from './db.js';
import type { AcceptDto, EditDto, GuestDto, RsvpDto } from './dto.js';
import { type Decision, notice } from './notice-texts.js';

export type Status = 'pending' | Decision | 'not_coming';

export interface Guest {
  id: string; name: string; phone: string | null; attending: boolean; guests: number;
  message: string; lang: 'fr' | 'en'; source: 'site' | 'couple'; created_at: Date; updated_at: Date; changes: number; status: Status;
  /** The latest WhatsApp message for this guest, all null if there is none. */
  notice_kind: Decision | null; notice_state: 'queued' | 'sent' | 'failed' | null; notice_error: string | null;
}

const SELECT = `
  select g.*, (select count(*)::int from rsvp_history h where h.guest_id = g.id) as changes,
         n.kind as notice_kind, n.state as notice_state, n.last_error as notice_error
  from guests g left join lateral (select kind, state, last_error from notifications where guest_id = g.id order by id desc limit 1) n on true`;
/** Whoever comes comes to every ceremony. Nothing reads them back; the table is still filled. */
const CEREMONIES = ['trad', 'civil', 'church', 'party'];

/** Someone who is not coming counts for nobody. Someone who is coming counts for at least one. */
const tidy = (a: GuestDto) => ({
  name: a.name, phone: a.phone ?? null, message: a.message ?? '', attending: a.attending,
  guests: a.attending ? Math.max(1, a.guests) : 0,
});
type Tidy = ReturnType<typeof tidy>;

const taken = (e: unknown): never => {
  if ((e as { code?: string }).code === '23505') throw new ConflictException('This phone number belongs to another guest');
  throw e;
};

/** Refuses what was asked from an outdated page. "seen" is compared to the millisecond, which is what "updated_at" carries on both sides. */
function unchanged(guest: Guest, { seen, expect }: AcceptDto) {
  if ((seen !== undefined && new Date(seen).getTime() !== guest.updated_at.getTime()) || (expect !== undefined && expect !== guest.status))
    throw new ConflictException('This answer changed since you opened it');
}

/** A new "yes" from the site waits for the couple, and so does a bigger party than the one they accepted. */
function afterAnswer(old: Guest, a: Tidy): Status {
  if (!a.attending) return 'not_coming';
  if (old.status === 'not_coming' || (old.status === 'accepted' && a.guests > old.guests)) return 'pending';
  return old.status;
}

/** What the couple type themselves needs no approval. */
function afterEdit(old: Guest, a: Tidy): Status {
  if (!a.attending) return 'not_coming';
  return old.status === 'not_coming' ? 'accepted' : old.status;
}

@Injectable()
export class GuestsService {
  constructor(private readonly db: Db, @Inject(CONFIG) private readonly config: Config) {}

  /** From the public form. The same number answering again replaces the first answer, which goes to the history. */
  async answer(dto: RsvpDto): Promise<void> {
    const a = tidy(dto), lang = dto.lang ?? 'fr';
    await this.db.transaction(async (query) => {
      const [made] = await query<{ id: string }>(
        `insert into guests (name, phone, attending, guests, message, lang, source, status) values ($1, $2, $3, $4, $5, $6, 'site', $7) on conflict (phone) do nothing returning id`,
        [a.name, a.phone, a.attending, a.guests, a.message, lang, a.attending ? 'pending' : 'not_coming']);
      if (made) { await this.setCeremonies(query, made.id, a.attending); return; }
      const [old] = await query<{ id: string }>('select id from guests where phone = $1 for update', [a.phone]);
      await this.replace(query, old.id, a, afterAnswer);
      await query('update guests set lang = $2 where id = $1', [old.id, lang]);
    });
  }

  list(): Promise<Guest[]> { return this.db.query<Guest>(`${SELECT} order by g.updated_at desc, g.id`); }

  async add(dto: GuestDto): Promise<Guest> {
    const a = tidy(dto);
    const id = await this.db.transaction(async (query) => {
      const [made] = await query<{ id: string }>(
        `insert into guests (name, phone, attending, guests, message, source, status) values ($1, $2, $3, $4, $5, 'couple', $6) returning id`,
        [a.name, a.phone, a.attending, a.guests, a.message, a.attending ? 'accepted' : 'not_coming']);
      await this.setCeremonies(query, made.id, a.attending);
      return made.id;
    }).catch(taken);
    return this.one(id);
  }

  async edit(id: string, dto: EditDto): Promise<Guest> {
    await this.db.transaction(async (query) => {
      unchanged(await this.locked(query, id), { seen: dto.seen });
      await this.replace(query, id, tidy(dto), afterEdit);
    }).catch(taken);
    return this.one(id);
  }

  /** Accept or decline, for all ceremonies. Asking twice changes nothing, so a double click sends one message. */
  async decide(id: string, decision: Decision, notify: boolean, shown: AcceptDto): Promise<Guest> {
    await this.db.transaction(async (query) => {
      const guest = await this.locked(query, id);
      unchanged(guest, shown);
      if (guest.status === 'not_coming') throw new ConflictException('This guest said they are not coming');
      if (guest.status === decision) {
        if (!notify) await this.cancel(query, id);
        return;
      }
      await this.cancel(query, id);
      await query('update guests set status = $2 where id = $1', [id, decision]);
      if (decision === 'accepted') await this.setCeremonies(query, id, true);
      if (!notify || !guest.phone) return;
      const body = notice(decision, guest, this.config.publicOrigin); // written again from fresh data when it leaves
      await query('insert into notifications (guest_id, kind, phone, body) values ($1, $2, $3, $4)', [id, decision, guest.phone, body]);
    });
    return this.one(id);
  }

  /** The latest message again, to the number the guest has now. */
  async resend(id: string, shown: AcceptDto): Promise<Guest> {
    await this.db.transaction(async (query) => {
      const guest = await this.locked(query, id);
      unchanged(guest, shown);
      const [last] = await query<{ kind: Decision }>('select kind from notifications where guest_id = $1 order by id desc limit 1', [id]);
      if (!guest.phone || !last) throw new ConflictException('There is no message to send again');
      // An old "accepted" must not reach someone who has since been declined or is waiting again.
      if (last.kind !== guest.status) throw new ConflictException('The decision changed since this message');
      await query('insert into notifications (guest_id, kind, phone, body) values ($1, $2, $3, $4)', [id, last.kind, guest.phone, notice(last.kind, guest, this.config.publicOrigin)]);
    });
    return this.one(id);
  }

  async remove(id: string): Promise<void> {
    if (!(await this.db.query('delete from guests where id = $1 returning id', [id])).length) throw new NotFoundException();
  }

  async history(id: string) {
    return this.db.query<{ answer: Tidy; replaced_at: Date }>('select answer, replaced_at from rsvp_history where guest_id = $1 order by replaced_at desc, id desc limit 50', [id]);
  }

  /** "coming" and "people" count accepted guests only. */
  async summary() {
    const [totals] = await this.db.query<{ answers: number; coming: number; people: number; absent: number; pending: number; pending_people: number; declined: number }>(`
      select count(*)::int as answers,
             count(*) filter (where status = 'accepted')::int as coming,
             coalesce(sum(guests) filter (where status = 'accepted'), 0)::int as people,
             count(*) filter (where status = 'not_coming')::int as absent,
             count(*) filter (where status = 'pending')::int as pending,
             coalesce(sum(guests) filter (where status = 'pending'), 0)::int as pending_people,
             count(*) filter (where status = 'declined')::int as declined
      from guests`);
    return totals;
  }

  private async one(id: string): Promise<Guest> {
    const [guest] = await this.db.query<Guest>(`${SELECT} where g.id = $1`, [id]);
    if (!guest) throw new NotFoundException();
    return guest;
  }

  /** Holds the guest until the transaction ends, then reads it. */
  private async locked(query: Query, id: string): Promise<Guest> {
    if (!(await query('select 1 from guests where id = $1 for update', [id])).length) throw new NotFoundException();
    const [guest] = await query<Guest>(`${SELECT} where g.id = $1`, [id]);
    return guest;
  }

  private async replace(query: Query, id: string, a: Tidy, status: (old: Guest, a: Tidy) => Status) {
    const [old] = await query<Guest>(`${SELECT} where g.id = $1`, [id]);
    const before: Tidy = { name: old.name, phone: old.phone, message: old.message, attending: old.attending, guests: old.guests };
    if (JSON.stringify(before) === JSON.stringify(a)) return; // sent twice, nothing new
    await query('insert into rsvp_history (guest_id, answer) values ($1, $2)', [id, before]);
    const next = status(old, a);
    if (next !== old.status) await this.cancel(query, id);
    await query('update guests set name = $2, phone = $3, attending = $4, guests = $5, message = $6, status = $7, updated_at = now() where id = $1', [id, a.name, a.phone, a.attending, a.guests, a.message, next]);
    await this.setCeremonies(query, id, a.attending);
  }

  /** A message still waiting tells what is no longer so. */
  private async cancel(query: Query, id: string) {
    await query(`update notifications set state = 'failed', last_error = 'superseded' where guest_id = $1 and state = 'queued'`, [id]);
  }

  private async setCeremonies(query: Query, id: string, attending: boolean) {
    await query('delete from guest_ceremonies where guest_id = $1', [id]);
    if (attending) await query('insert into guest_ceremonies (guest_id, ceremony) select $1, unnest($2::text[])', [id, CEREMONIES]);
  }
}
