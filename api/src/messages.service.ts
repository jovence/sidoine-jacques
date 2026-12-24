import { Injectable, NotFoundException } from '@nestjs/common';
import { Db } from './db.js';
import type { MessageDto, ReactionDto } from './dto.js';

export interface Message { id: string; name: string; message: string; created_at: Date; reactions: Record<string, number>; hidden?: boolean; }

const COLUMNS = `m.id, m.name, m.body as message, m.created_at,
  coalesce((select jsonb_object_agg(r.emoji, r.n) from (select emoji, count(*)::int as n from message_reactions where message_id = m.id group by emoji) r), '{}') as reactions`;

@Injectable()
export class MessagesService {
  constructor(private readonly db: Db) {}

  /** What every visitor sees. */
  visible(): Promise<Message[]> { return this.db.query<Message>(`select ${COLUMNS} from messages m where not m.hidden order by m.created_at desc, m.id limit 300`); }

  /** What the couple see: hidden messages too. */
  all(): Promise<Message[]> { return this.db.query<Message>(`select ${COLUMNS}, m.hidden from messages m order by m.created_at desc, m.id`); }

  async add(dto: MessageDto): Promise<Message> {
    // The same words from the same name within ten minutes are a double tap, not a second message.
    const [twin] = await this.db.query<Message>(`select ${COLUMNS} from messages m where m.name = $1 and m.body = $2 and not m.hidden and m.created_at > now() - interval '10 minutes' limit 1`, [dto.name, dto.message]);
    if (twin) return twin;
    const [made] = await this.db.query<Message>(`insert into messages as m (name, body) values ($1, $2) returning m.id, m.name, m.body as message, m.created_at, '{}'::jsonb as reactions`, [dto.name, dto.message]);
    return made;
  }

  async react(id: string, { emoji, device, on }: ReactionDto): Promise<void> {
    if (!(await this.db.query('select 1 from messages where id = $1 and not hidden', [id])).length) throw new NotFoundException();
    if (on) await this.db.query('insert into message_reactions (message_id, emoji, device) values ($1, $2, $3) on conflict do nothing', [id, emoji, device]);
    else await this.db.query('delete from message_reactions where message_id = $1 and emoji = $2 and device = $3', [id, emoji, device]);
  }

  async setHidden(id: string, hidden: boolean): Promise<void> {
    if (!(await this.db.query('update messages set hidden = $2 where id = $1 returning id', [id, hidden])).length) throw new NotFoundException();
  }

  async remove(id: string): Promise<void> {
    if (!(await this.db.query('delete from messages where id = $1 returning id', [id])).length) throw new NotFoundException();
  }
}
