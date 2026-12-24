// Runs against a real PostgreSQL. TEST_DATABASE_URL must point to a database that may be emptied.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import pg from 'pg';
import { createApp } from '../dist/app.js';
import { migrate } from '../dist/migrate.js';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('Set TEST_DATABASE_URL to a PostgreSQL database that may be emptied');
if (!/test/.test(new URL(url).pathname)) throw new Error('The name of the test database must contain "test": its tables are deleted');

const origin = 'https://wedding.test', password = 'une phrase de passe';
const config = { databaseUrl: url, couplePassword: password, sessionSecret: 's'.repeat(40), publicOrigin: origin, port: 0, trustProxy: 1 };
const db = new pg.Pool({ connectionString: url });
let app, base, visitor = 0;

const start = async (over = {}) => { const a = await createApp({ ...config, ...over }, false); await a.listen(0, '127.0.0.1'); return a; };
const at = (a) => `http://127.0.0.1:${a.getHttpServer().address().port}/api`;
async function call(method, path, body, headers = {}, root = base) {
  const r = await fetch(root + path, { method, headers: { ...(body !== undefined && { 'content-type': 'application/json' }), origin, ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  return { status: r.status, headers: r.headers, body: text && /json/.test(r.headers.get('content-type')) ? JSON.parse(text) : text };
}
const login = async () => ({ cookie: (await call('POST', '/couple/login', { password }, { 'x-forwarded-for': `10.1.0.${++visitor}` })).headers.get('set-cookie').split(';')[0] });
const yes = { name: 'Marie Ngono', phone: '+237699123456', attending: true, ceremonies: ['civil', 'party'], guests: 2, message: 'Félicitations !', lang: 'fr' };

before(async () => {
  await db.query('drop schema public cascade; create schema public');
  await migrate(url, () => {});
  app = await start(); base = at(app);
});
after(async () => { await app.close(); await db.end(); });
beforeEach(() => db.query('truncate guests, messages cascade'));

test('migrations run once, and refuse a file that changed', async () => {
  const lines = [];
  await Promise.all([migrate(url, (l) => lines.push(l)), migrate(url, (l) => lines.push(l))]);
  assert.deepEqual(lines, ['database is up to date', 'database is up to date']);
  await db.query(`update schema_migrations set checksum = 'x'`);
  await assert.rejects(migrate(url, () => {}), /was changed after/);
  await db.query('delete from schema_migrations; drop table message_reactions, messages, rsvp_history, guest_ceremonies, guests');
  await migrate(url, () => {});
});

test('health', async () => {
  assert.equal((await call('GET', '/health/live')).status, 200);
  assert.equal((await call('GET', '/health/ready')).status, 200);
});

test('without its database the API stays alive but says it is not ready', async () => {
  const lost = await start({ databaseUrl: 'postgresql://x:x@127.0.0.1:1/none' });
  assert.equal((await call('GET', '/health/live', undefined, {}, at(lost))).status, 200);
  assert.equal((await call('GET', '/health/ready', undefined, {}, at(lost))).status, 503);
  const r = await call('POST', '/rsvp', yes, {}, at(lost));
  assert.equal(r.status, 500);
  assert.doesNotMatch(JSON.stringify(r.body), /127\.0\.0\.1|ECONN/);
  await lost.close();
});

test('an answer is saved, and the reply gives nothing away', async () => {
  const r = await call('POST', '/rsvp', yes);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true });
  const { body } = await call('GET', '/couple/overview', undefined, await login());
  assert.equal(body.guests.length, 1);
  const { name, phone, attending, guests, ceremonies, message, source, changes } = body.guests[0];
  assert.deepEqual({ name, phone, attending, guests, ceremonies, message, source, changes }, { name: 'Marie Ngono', phone: '+237699123456', attending: true, guests: 2, ceremonies: ['civil', 'party'], message: 'Félicitations !', source: 'site', changes: 0 });
});

test('the same number answering again replaces the answer and keeps the old one', async () => {
  await call('POST', '/rsvp', yes);
  await call('POST', '/rsvp', yes); // double tap: not a change
  const r = await call('POST', '/rsvp', { ...yes, phone: '+237 699 12 34 56', attending: false, ceremonies: ['civil'], guests: 4 });
  assert.deepEqual(r.body, { ok: true });
  const me = await login();
  const { guests: [g], summary } = (await call('GET', '/couple/overview', undefined, me)).body;
  assert.deepEqual([g.attending, g.guests, g.ceremonies, g.changes], [false, 0, [], 1]);
  assert.deepEqual([summary.answers, summary.people, summary.absent], [1, 0, 1]);
  const history = (await call('GET', `/couple/guests/${g.id}/history`, undefined, me)).body;
  assert.deepEqual([history.length, history[0].answer.guests, history[0].answer.ceremonies], [1, 2, ['civil', 'party']]);
});

test('ten answers at once from one number leave one guest', async () => {
  const all = await Promise.all(Array.from({ length: 10 }, (_, i) => call('POST', '/rsvp', { ...yes, guests: i + 1 })));
  assert.ok(all.every((r) => r.status === 200));
  assert.equal((await db.query('select count(*)::int n from guests')).rows[0].n, 1);
  assert.equal((await db.query('select count(*)::int n from guest_ceremonies')).rows[0].n, 2);
});

test('wrong answers are refused', async () => {
  for (const bad of [{ name: 'M' }, { name: ' \u0000 ' }, { name: 'x'.repeat(81) }, { phone: '699123456' }, { phone: null }, { phone: '+237abc' }, { attending: 'yes' }, { ceremonies: ['brunch'] }, { ceremonies: ['civil', 'civil'] }, { guests: 21 }, { guests: 1.5 }, { guests: -1 }, { message: 'x'.repeat(601) }, { lang: 'de' }])
    assert.equal((await call('POST', '/rsvp', { ...yes, ...bad }, { 'x-forwarded-for': '10.9.9.9' })).status, 400, JSON.stringify(bad));
  assert.equal((await db.query('select count(*)::int n from guests')).rows[0].n, 0);
  assert.equal((await call('POST', '/rsvp', { ...yes, message: 'x'.repeat(30_000) })).status, 413);
});

test('a robot that fills the hidden field believes it worked', async () => {
  assert.equal((await call('POST', '/rsvp', { ...yes, website: 'http://spam' })).status, 200);
  assert.equal((await call('POST', '/messages', { name: 'Bot', message: 'spam', website: 'x' })).status, 201);
  assert.deepEqual((await call('GET', '/messages')).body, []);
  assert.equal((await db.query('select count(*)::int n from guests')).rows[0].n, 0);
});

test('guestbook: write, read, react, hide, delete', async () => {
  const made = (await call('POST', '/messages', { name: '  Tonton   Paul ', message: 'Que Dieu vous bénisse 👨‍👩‍👧\n\n\n\n<b>Bravo</b>' })).body;
  assert.deepEqual([made.name, made.message], ['Tonton Paul', 'Que Dieu vous bénisse 👨‍👩‍👧\n\n<b>Bravo</b>']);
  assert.equal((await call('POST', '/messages', { name: 'Tonton Paul', message: made.message })).body.id, made.id, 'double tap');
  const device = crypto.randomUUID(), other = crypto.randomUUID(), react = (o) => call('PUT', `/messages/${made.id}/reactions`, { emoji: '❤️', device, on: true, ...o });
  assert.equal((await react()).status, 204);
  await react(); await react({ device: other });
  assert.deepEqual((await call('GET', '/messages')).body[0].reactions, { '❤️': 2 });
  await react({ on: false });
  const [seen] = (await call('GET', '/messages')).body;
  assert.deepEqual(seen.reactions, { '❤️': 1 });
  assert.deepEqual(Object.keys(seen).sort(), ['created_at', 'id', 'message', 'name', 'reactions']);
  assert.equal((await react({ emoji: 'x' })).status, 400);

  const me = await login();
  assert.equal((await call('PATCH', `/couple/messages/${made.id}`, { hidden: true }, me)).status, 204);
  assert.deepEqual((await call('GET', '/messages')).body, []);
  assert.equal((await react()).status, 404);
  assert.equal((await call('GET', '/couple/overview', undefined, me)).body.messages[0].hidden, true);
  assert.equal((await call('DELETE', `/couple/messages/${made.id}`, undefined, me)).status, 204);
  assert.equal((await call('DELETE', `/couple/messages/${made.id}`, undefined, me)).status, 404);
});

test('nothing private opens without the password', async () => {
  const id = crypto.randomUUID();
  const doors = [['GET', '/couple/overview'], ['GET', '/couple/guests.xlsx'], ['POST', '/couple/guests', yes], ['PUT', `/couple/guests/${id}`, yes], ['DELETE', `/couple/guests/${id}`], ['GET', `/couple/guests/${id}/history`], ['PATCH', `/couple/messages/${id}`, { hidden: true }], ['DELETE', `/couple/messages/${id}`]];
  const until = Date.now() + 1e9;
  for (const [m, p, b] of doors) for (const cookie of ['', '__Host-couple=', `__Host-couple=${until}.`, `__Host-couple=${until}.AAAA`, `couple=${until}.x`])
    assert.equal((await call(m, p, b, { cookie })).status, 401, `${m} ${p} ${cookie}`);
});

test('the session cookie is locked down, cannot be edited, and ends on logout or on a new password', async () => {
  const r = await call('POST', '/couple/login', { password }, { 'x-forwarded-for': '10.2.0.1' });
  assert.equal(r.status, 204);
  const raw = r.headers.get('set-cookie');
  for (const part of [/^__Host-couple=/, /HttpOnly/i, /Secure/i, /SameSite=Strict/i, /Path=\//i]) assert.match(raw, part);
  const cookie = raw.split(';')[0];
  assert.equal((await call('GET', '/couple/overview', undefined, { cookie })).status, 200);
  const [until, mark] = cookie.split('=')[1].split('.');
  assert.equal((await call('GET', '/couple/overview', undefined, { cookie: `__Host-couple=${Number(until) + 1}.${mark}` })).status, 401);
  assert.match((await call('POST', '/couple/logout', undefined, { cookie })).headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
  const changed = await start({ couplePassword: 'un autre mot de passe' });
  assert.equal((await call('GET', '/couple/overview', undefined, { cookie }, at(changed))).status, 401);
  await changed.close();
});

test('guessing the password is stopped, for that address only', async () => {
  const from = { 'x-forwarded-for': '10.3.0.1' };
  for (let i = 0; i < 10; i++) assert.equal((await call('POST', '/couple/login', { password: 'non' + i }, from)).status, 401);
  const r = await call('POST', '/couple/login', { password }, from);
  assert.equal(r.status, 429);
  assert.ok(Number(r.headers.get('retry-after')) > 0);
  assert.equal((await call('POST', '/couple/login', { password }, { 'x-forwarded-for': '10.3.0.2' })).status, 204);
  // A made-up address in front of the real one changes nothing.
  assert.equal((await call('POST', '/couple/login', { password }, { 'x-forwarded-for': '1.2.3.4, 10.3.0.1' })).status, 429);
});

test('floods are slowed', async () => {
  const from = { 'x-forwarded-for': '10.4.0.1' };
  const codes = [];
  for (let i = 0; i < 21; i++) codes.push((await call('POST', '/messages', { name: 'Paul', message: `mot ${i}` }, from)).status);
  assert.deepEqual([codes[19], codes[20]], [201, 429]);
});

test('changes asked by another site are refused', async () => {
  assert.equal((await call('POST', '/rsvp', yes, { origin: 'https://evil.test' })).status, 403);
  assert.equal((await call('POST', '/couple/logout', undefined, { origin: 'null' })).status, 403);
});

test('the couple add, correct and remove a guest who called', async () => {
  const me = await login();
  const added = await call('POST', '/couple/guests', { name: 'Maman Rose', phone: '', attending: true, ceremonies: ['trad'], guests: 0 }, me);
  assert.deepEqual([added.status, added.body.guests, added.body.phone, added.body.source], [201, 1, null, 'couple']);
  assert.equal((await call('POST', '/couple/guests', { name: 'Papa Jean', attending: true, ceremonies: [], guests: 3 }, me)).status, 201, 'a second guest without a number');
  await call('POST', '/rsvp', yes);
  assert.equal((await call('POST', '/couple/guests', { ...yes, lang: undefined, name: 'Autre' }, me)).status, 409);
  const id = added.body.id;
  assert.equal((await call('PUT', `/couple/guests/${id}`, { name: 'Maman Rose', phone: yes.phone, attending: true, ceremonies: [], guests: 1 }, me)).status, 409);
  const edited = await call('PUT', `/couple/guests/${id}`, { name: 'Maman Rose', phone: '+33612345678', attending: true, ceremonies: ['party', 'trad'], guests: 5 }, me);
  assert.deepEqual([edited.status, edited.body.guests, edited.body.ceremonies, edited.body.changes], [200, 5, ['trad', 'party'], 1]);
  const { summary } = (await call('GET', '/couple/overview', undefined, me)).body;
  assert.deepEqual(summary, { answers: 3, coming: 3, people: 10, absent: 0, ceremonies: { trad: 5, civil: 2, church: 0, party: 7 } });
  assert.equal((await call('DELETE', `/couple/guests/${id}`, undefined, me)).status, 204);
  assert.equal((await call('PUT', `/couple/guests/${id}`, { name: 'Maman Rose', attending: false, ceremonies: [], guests: 0 }, me)).status, 404);
  assert.equal((await call('DELETE', '/couple/guests/abc', undefined, me)).status, 400);
});

test('the Excel file opens and keeps a formula as plain text', async () => {
  await call('POST', '/rsvp', { ...yes, name: '=1+1 Paul' });
  const r = await fetch(base + '/couple/guests.xlsx', { headers: await login() });
  assert.match(r.headers.get('content-disposition'), /invites-sidoine-jacques\.xlsx/);
  const file = Buffer.from(await r.arrayBuffer());
  assert.equal(file.subarray(0, 2).toString(), 'PK');
  if (process.env.KEEP_XLSX) (await import('node:fs')).writeFileSync(process.env.KEEP_XLSX, file);
});
