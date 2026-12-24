import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import pg from 'pg';
import { CONFIG, type Config, connection } from './config.js';

export type Query = <T extends pg.QueryResultRow>(sql: string, values?: unknown[]) => Promise<T[]>;

@Injectable()
export class Db implements OnApplicationShutdown {
  private readonly pool: pg.Pool;

  constructor(@Inject(CONFIG) config: Config) {
    this.pool = new pg.Pool({
      ...connection(config.databaseUrl),
      application_name: 'sidoine-jacques-api',
      max: 5,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      statement_timeout: 10_000,
    });
    // A dropped idle connection is replaced on the next query; without this listener it would stop the program.
    this.pool.on('error', (e) => new Logger('Db').warn(`idle connection lost: ${e.message}`));
  }

  query: Query = async (sql, values) => (await this.pool.query(sql, values)).rows as never;

  /** Runs everything in one transaction: all of it is saved, or none. */
  async transaction<T>(work: (query: Query) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    let broken: Error | undefined;
    try {
      await client.query('begin');
      const result = await work(async (sql, values) => (await client.query(sql, values)).rows as never);
      await client.query('commit');
      return result;
    } catch (e) {
      await client.query('rollback').catch((r: Error) => { broken = r; });
      throw e;
    } finally {
      client.release(broken);
    }
  }

  onApplicationShutdown() { return this.pool.end(); }
}
