import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Db, type Query } from './db.js';
import { CEREMONIES, type Ceremony, type GuestDto, type RsvpDto } from './dto.js';

export interface Guest {
  id: string; name: string; phone: string | null; attending: boolean; guests: number; ceremonies: Ceremony[];
  message: string; lang: string; source: 'site' | 'couple'; created_at: Date; updated_at: Date; changes: number;
}

const SELECT = `
  select g.*, coalesce((select array_agg(c.ceremony order by array_position($1::text[], c.ceremony)) from guest_ceremonies c where c.guest_id = g.id), '{}') as ceremonies,
         (select count(*)::int from rsvp_history h where h.guest_id = g.id) as changes
  from guests g`;
const ORDER = [...CEREMONIES];

/** Someone who is not coming has no ceremony and counts for nobody. Someone who is coming counts for at least one. */
const tidy = (a: GuestDto) => ({
  name: a.name, phone: a.phone ?? null, message: a.message ?? '', attending: a.attending,
  guests: a.attending ? Math.max(1, a.guests) : 0,
  ceremonies: a.attending ? a.ceremonies : [],
});
type Tidy = ReturnType<typeof tidy>;

const taken = (e: unknown): never => {
  if ((e as { code?: string }).code === '23505') throw new ConflictException('This phone number belongs to another guest');
  throw e;
};

@Injectable()
export class GuestsService {
  constructor(private readonly db: Db) {}

  /** From the public form. The same number answering again replaces the first answer, which goes to the history. */
  async answer(dto: RsvpDto): Promise<void> {
    const a = tidy(dto), lang = dto.lang ?? 'fr';
    await this.db.transaction(async (query) => {
      const [made] = await query<{ id: string }>(
        `insert into guests (name, phone, attending, guests, message, lang, source) values ($1, $2, $3, $4, $5, $6, 'site') on conflict (phone) do nothing returning id`,
        [a.name, a.phone, a.attending, a.guests, a.message, lang]);
      if (made) { await this.setCeremonies(query, made.id, a.ceremonies); return; }
      const [old] = await query<{ id: string }>('select id from guests where phone = $1 for update', [a.phone]);
      await this.replace(query, old.id, a);
      await query('update guests set lang = $2 where id = $1', [old.id, lang]);
    });
  }

  list(): Promise<Guest[]> { return this.db.query<Guest>(`${SELECT} order by g.updated_at desc, g.id`, [ORDER]); }

  async add(dto: GuestDto): Promise<Guest> {
    const a = tidy(dto);
    const id = await this.db.transaction(async (query) => {
      const [made] = await query<{ id: string }>(
        `insert into guests (name, phone, attending, guests, message, source) values ($1, $2, $3, $4, $5, 'couple') returning id`,
        [a.name, a.phone, a.attending, a.guests, a.message]);
      await this.setCeremonies(query, made.id, a.ceremonies);
      return made.id;
    }).catch(taken);
    return this.one(id);
  }

  async edit(id: string, dto: GuestDto): Promise<Guest> {
    await this.db.transaction(async (query) => {
      if (!(await query('select 1 from guests where id = $1 for update', [id])).length) throw new NotFoundException();
      await this.replace(query, id, tidy(dto));
    }).catch(taken);
    return this.one(id);
  }

  async remove(id: string): Promise<void> {
    if (!(await this.db.query('delete from guests where id = $1 returning id', [id])).length) throw new NotFoundException();
  }

  async history(id: string) {
    return this.db.query<{ answer: Tidy; replaced_at: Date }>('select answer, replaced_at from rsvp_history where guest_id = $1 order by replaced_at desc, id desc limit 50', [id]);
  }

  async summary() {
    const [totals] = await this.db.query<{ answers: number; coming: number; people: number; absent: number }>(
      `select count(*)::int as answers, count(*) filter (where attending)::int as coming, coalesce(sum(guests), 0)::int as people, count(*) filter (where not attending)::int as absent from guests`);
    const rows = await this.db.query<{ ceremony: Ceremony; people: number }>('select c.ceremony, sum(g.guests)::int as people from guest_ceremonies c join guests g on g.id = c.guest_id group by 1');
    const found = new Map(rows.map((r) => [r.ceremony, r.people]));
    return { ...totals, ceremonies: Object.fromEntries(CEREMONIES.map((c) => [c, found.get(c) ?? 0])) };
  }

  private async one(id: string): Promise<Guest> {
    const [guest] = await this.db.query<Guest>(`${SELECT} where g.id = $2`, [ORDER, id]);
    if (!guest) throw new NotFoundException();
    return guest;
  }

  private async replace(query: Query, id: string, a: Tidy) {
    const [old] = await query<Guest>(`${SELECT} where g.id = $2`, [ORDER, id]);
    const before: Tidy = { name: old.name, phone: old.phone, message: old.message, attending: old.attending, guests: old.guests, ceremonies: old.ceremonies };
    const after = { ...a, ceremonies: ORDER.filter((c) => a.ceremonies.includes(c)) };
    if (JSON.stringify(before) === JSON.stringify(after)) return; // sent twice, nothing new
    await query('insert into rsvp_history (guest_id, answer) values ($1, $2)', [id, before]);
    await query('update guests set name = $2, phone = $3, attending = $4, guests = $5, message = $6, updated_at = now() where id = $1', [id, a.name, a.phone, a.attending, a.guests, a.message]);
    await this.setCeremonies(query, id, a.ceremonies);
  }

  private async setCeremonies(query: Query, id: string, ceremonies: Ceremony[]) {
    await query('delete from guest_ceremonies where guest_id = $1', [id]);
    await query('insert into guest_ceremonies (guest_id, ceremony) select $1, unnest($2::text[])', [id, ceremonies]);
  }
}
