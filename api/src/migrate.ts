// Applies the files of migrations/ in order, each one once. Safe to run at every start and from several copies at a time.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { connection, databaseUrl } from './config.js';

const LOCK = 160127; // any fixed number, shared by every copy of this program
const folder = new URL('../migrations/', import.meta.url);

export async function migrate(url: string, log: (line: string) => void = console.log) {
  const client = new pg.Client({ ...connection(url), application_name: 'sidoine-jacques-migrate', connectionTimeoutMillis: 10_000 });
  await client.connect();
  try {
    await client.query('select pg_advisory_lock($1)', [LOCK]);
    await client.query('create table if not exists schema_migrations (name text primary key, checksum text not null, applied_at timestamptz not null default now())');
    const done = new Map((await client.query<{ name: string; checksum: string }>('select name, checksum from schema_migrations')).rows.map((r) => [r.name, r.checksum]));
    for (const name of (await readdir(folder)).filter((f) => f.endsWith('.sql')).sort()) {
      const sql = await readFile(new URL(name, folder), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      if (done.has(name)) {
        if (done.get(name) !== checksum) throw new Error(`${name} was changed after it was applied. Put it back and write a new file instead.`);
        continue;
      }
      await client.query('begin');
      try {
        await client.query(sql);
        await client.query('insert into schema_migrations (name, checksum) values ($1, $2)', [name, checksum]);
        await client.query('commit');
      } catch (e) { await client.query('rollback'); throw e; }
      log(`applied ${name}`);
    }
    log('database is up to date');
  } finally { await client.end(); } // also frees the lock
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrate(databaseUrl()).catch((e: Error) => { console.error(`migration failed: ${e.message}`); process.exit(1); });
}
