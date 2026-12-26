// The couple's decisions and the WhatsApp queue, against a real PostgreSQL and a pretend NKUL on this computer.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import pg from 'pg';
import { createApp } from '../dist/app.js';
import { readConfig } from '../dist/config.js';
import { migrate } from '../dist/migrate.js';
import { NkulService } from '../dist/nkul.service.js';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('Set TEST_DATABASE_URL to a PostgreSQL database that may be emptied');
if (!/test/.test(new URL(url).pathname)) throw new Error('The name of the test database must contain "test": its tables are deleted');

const origin = 'https://wedding.test', password = 'une phrase de passe', key = 'nk_test_secret_that_must_not_leak';
const config = { databaseUrl: url, couplePassword: password, sessionSecret: 's'.repeat(40), publicOrigin: origin, port: 0, trustProxy: 1 };
const db = new pg.Pool({ connectionString: url });
const mock = { calls: [], reply: null };
let app, sender, server, base, me, visitor = 0;

const accepted = () => ({ status: 202, body: { id: 'msg_1', status: 'queued' } });
const failure = (status, code, headers) => () => ({ status, headers, body: { error: { code, message: `secret detail ${key}`, request_id: 'r1' } } });

const start = async (over = {}) => { const a = await createApp({ ...config, ...over }, false); await a.listen(0, '127.0.0.1'); return a; };
const at = (a) => `http://127.0.0.1:${a.getHttpServer().address().port}/api`;
async function call(method, path, body, headers = me, root = base) {
  const r = await fetch(root + path, { method, headers: { ...(body !== undefined && { 'content-type': 'application/json' }), origin, ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  return { status: r.status, text, body: text && /json/.test(r.headers.get('content-type')) ? JSON.parse(text) : text };
}
const answer = { name: 'Marie Ngono', phone: '+237699123456', attending: true, ceremonies: ['civil'], guests: 2, lang: 'fr' };
const rsvp = async (over = {}) => {
  const r = await call('POST', '/rsvp', { ...answer, ...over }, { 'x-forwarded-for': `10.5.${++visitor >> 8}.${visitor & 255}` });
  assert.equal(r.status, 200);
  return (await db.query('select * from guests where phone = $1', [over.phone ?? answer.phone])).rows[0];
};
const act = (id, what, body) => call('POST', `/couple/guests/${id}/${what}`, body);
const notes = async () => (await db.query('select * from notifications order by id')).rows;
const overview = async () => (await call('GET', '/couple/overview')).body;

before(async () => {
  await db.query('drop schema public cascade; create schema public');
  await migrate(url, () => {});
  server = createServer(async (req, res) => {
    let raw = '';
    for await (const part of req) raw += part;
    mock.calls.push({ method: req.method, url: req.url, headers: req.headers, body: JSON.parse(raw) });
    const { status, headers, body } = await mock.reply();
    res.writeHead(status, { 'content-type': 'application/json', ...headers }).end(JSON.stringify(body));
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  // No timer: each test sends by hand.
  app = await start({ nkulKey: key, nkulUrl: `http://127.0.0.1:${server.address().port}/v1`, nkulEveryMs: 0 });
  base = at(app);
  sender = app.get(NkulService);
  me = {};
  const r = await fetch(base + '/couple/login', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ password }) });
  me = { cookie: r.headers.get('set-cookie').split(';')[0] };
});
after(async () => { await app.close(); server.close(); await db.end(); });
beforeEach(async () => { await db.query('truncate guests, messages cascade'); mock.calls = []; mock.reply = accepted; });

test('a yes from the site waits for the couple and counts for nobody yet', async () => {
  const made = await rsvp();
  assert.equal(made.status, 'pending');
  const { summary, guests: [g] } = await overview();
  assert.deepEqual(summary, { answers: 1, coming: 0, people: 0, absent: 0, pending: 1, pending_people: 2, declined: 0 });
  assert.deepEqual([g.status, g.notice_kind, g.notice_state, g.notice_error], ['pending', null, null, null]);
});

test('accept: the guest is invited and one message is queued, however many clicks', async () => {
  const { id } = await rsvp();
  const all = await Promise.all([act(id, 'accept'), act(id, 'accept'), act(id, 'accept')]);
  assert.ok(all.every((r) => r.status === 200));
  assert.equal((await act(id, 'accept')).body.status, 'accepted');
  const rows = await notes();
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].kind, rows[0].phone, rows[0].state, rows[0].attempts], ['accepted', answer.phone, 'queued', 0]);
  assert.equal(rows[0].body, `Bonjour Marie Ngono,\n\nSidoine Vania et Jacques Romuald ont le plaisir de confirmer votre invitation à leur mariage, les 15 et 16 janvier 2027. Vous êtes attendu(e) à toutes les cérémonies, pour 2 personnes.\n\nLe programme, les lieux et les itinéraires : ${origin}\n\nNous avons hâte de partager ce moment avec vous. 🤍\nSidoine & Jacques`);
  const { summary } = await overview();
  assert.deepEqual([summary.coming, summary.people, summary.pending], [1, 2, 0]);
});

test('decline, then change of mind; each decision queues its own message in the guest language', async () => {
  const { id } = await rsvp({ lang: 'en', guests: 1 });
  const no = await act(id, 'decline');
  assert.deepEqual([no.status, no.body.status, no.body.notice_kind, no.body.notice_state], [200, 'declined', 'declined', 'queued']);
  await act(id, 'decline');
  assert.equal((await overview()).summary.declined, 1);
  assert.equal((await act(id, 'accept')).body.status, 'accepted');
  const rows = await notes();
  assert.deepEqual(rows.map((r) => r.kind), ['declined', 'accepted']);
  assert.equal(rows[0].body, 'Hello Marie Ngono,\n\nThank you for thinking of us. Sidoine and Jacques unfortunately won\'t be able to welcome you at their wedding. They thank you warmly for your thoughts and wish you all the best. 🤍\nSidoine & Jacques');
  assert.match(rows[1].body, /for 1 guest\./);
  // Only the message that still tells the truth leaves.
  await sender.tick();
  assert.equal(mock.calls.length, 1);
  assert.deepEqual((await notes()).map((r) => [r.state, r.last_error]), [['failed', 'superseded'], ['sent', null]]);
});

test('decline without a message, and a guest without a number', async () => {
  const { id } = await rsvp();
  const quiet = await act(id, 'decline', { notify: false });
  assert.deepEqual([quiet.status, quiet.body.status, quiet.body.notice_state], [200, 'declined', null]);
  const rose = (await call('POST', '/couple/guests', { name: 'Maman Rose', attending: true, ceremonies: [], guests: 1 })).body;
  assert.equal((await act(rose.id, 'decline', { notify: true })).body.status, 'declined');
  assert.equal((await act(rose.id, 'accept')).body.status, 'accepted');
  assert.equal((await act(rose.id, 'resend')).status, 409);
  assert.equal((await notes()).length, 0);
});

test('no decision for someone who is not coming, and 404 for nobody', async () => {
  const { id, status } = await rsvp({ attending: false });
  assert.equal(status, 'not_coming');
  for (const what of ['accept', 'decline']) assert.equal((await act(id, what)).status, 409);
  for (const what of ['accept', 'decline', 'resend']) assert.equal((await act(crypto.randomUUID(), what)).status, 404);
  assert.equal((await notes()).length, 0);
});

test('resend queues the latest message again, unless there is none or the decision moved', async () => {
  const { id } = await rsvp();
  assert.equal((await act(id, 'resend')).status, 409);
  await act(id, 'accept');
  await sender.tick();
  const again = await act(id, 'resend');
  assert.deepEqual([again.status, again.body.notice_kind, again.body.notice_state], [200, 'accepted', 'queued']);
  const rows = await notes();
  assert.deepEqual([rows.length, rows[1].body, rows[1].kind], [2, rows[0].body, 'accepted']);
  await act(id, 'decline', { notify: false });
  assert.equal((await act(id, 'resend')).status, 409);
});

test('answering again on the site moves the status by the rules', async () => {
  const state = async (over) => (await rsvp(over)).status;
  assert.equal(await state({ guests: 3 }), 'pending');
  assert.equal(await state({ guests: 4 }), 'pending', 'pending stays pending');
  const [{ id }] = (await db.query('select id from guests')).rows;
  await act(id, 'accept');
  assert.equal(await state({ guests: 4 }), 'accepted', 'nothing new');
  assert.equal(await state({ guests: 4, name: 'Marie N.' }), 'accepted', 'same party');
  assert.equal(await state({ guests: 2 }), 'accepted', 'smaller party');
  assert.equal(await state({ guests: 3 }), 'pending', 'bigger party than the one accepted');
  await act(id, 'decline');
  assert.equal(await state({ guests: 9 }), 'declined', 'declined stays declined');
  assert.equal(await state({ attending: false }), 'not_coming');
  assert.equal(await state({ attending: false, message: 'désolée' }), 'not_coming');
  assert.equal(await state({ guests: 1 }), 'pending', 'coming after all');
  assert.equal(await state({ attending: false }), 'not_coming', 'from pending');
  await rsvp();
  await act(id, 'accept');
  assert.equal(await state({ attending: false }), 'not_coming', 'from accepted');
});

test('what the couple type themselves needs no approval and sends nothing', async () => {
  const body = { name: 'Papa Jean', phone: '+237677000000', attending: true, ceremonies: [], guests: 2 };
  const put = async (id, over) => (await call('PUT', `/couple/guests/${id}`, { ...body, ...over })).body.status;
  const made = (await call('POST', '/couple/guests', body)).body;
  assert.equal(made.status, 'accepted');
  assert.equal(await put(made.id, { guests: 5 }), 'accepted');
  assert.equal(await put(made.id, { attending: false }), 'not_coming');
  assert.equal(await put(made.id, {}), 'accepted');
  await act(made.id, 'decline', { notify: false });
  assert.equal(await put(made.id, { guests: 7 }), 'declined');
  assert.equal((await call('POST', '/couple/guests', { name: 'Absent', attending: false, ceremonies: [], guests: 0 })).body.status, 'not_coming');
  const { id } = await rsvp();
  assert.equal(await put(id, { phone: answer.phone, guests: 6 }), 'pending');
  assert.equal((await notes()).length, 0);
  await assert.rejects(db.query(`update guests set status = 'not_coming' where id = $1`, [made.id]), /guests_status_attending/);
});

test('the new doors need the session, the right site and a sensible request', async () => {
  const { id } = await rsvp();
  for (const what of ['accept', 'decline', 'resend']) {
    assert.equal((await call('POST', `/couple/guests/${id}/${what}`, undefined, {})).status, 401);
    assert.equal((await call('POST', `/couple/guests/${id}/${what}`, undefined, { ...me, origin: 'https://evil.test' })).status, 403);
    assert.equal((await act('abc', what)).status, 400);
  }
  for (const notify of ['no', 0, null]) assert.equal((await act(id, 'decline', { notify })).status, 400, String(notify));
  assert.equal((await db.query('select status from guests')).rows[0].status, 'pending');
});

test('a message goes out with the key, its own idempotency key and a bare number', async () => {
  const { id } = await rsvp();
  await act(id, 'accept');
  await sender.tick();
  await sender.tick(); // nothing left
  assert.equal(mock.calls.length, 1);
  const [note] = await notes(), [seen] = mock.calls;
  assert.deepEqual([seen.method, seen.url], ['POST', '/v1/messages']);
  assert.equal(seen.headers.authorization, `Bearer ${key}`);
  assert.equal(seen.headers['content-type'], 'application/json');
  assert.equal(seen.headers['idempotency-key'], `sj-${id}-${note.id}`);
  assert.deepEqual(seen.body, { to: '237699123456', text: note.body });
  assert.deepEqual([note.state, note.nkul_id, note.attempts, note.last_error], ['sent', 'msg_1', 1, null]);
  assert.ok(note.sent_at);
});

test('one message per tick', async () => {
  for (const phone of ['+237690000001', '+237690000002']) await act((await rsvp({ phone })).id, 'accept');
  await sender.tick();
  assert.equal(mock.calls.length, 1);
  await sender.tick();
  assert.equal(mock.calls.length, 2);
});

test('the numbers of the browser tests are never handed to NKUL', async () => {
  const { id } = await rsvp({ phone: '+237600123456' });
  await act(id, 'accept');
  await sender.tick();
  const [note] = await notes();
  assert.deepEqual([note.state, note.nkul_id, mock.calls.length], ['sent', null, 0]);
});

test('a number without WhatsApp fails at once, and the key is nowhere to be seen', async () => {
  const { id } = await rsvp();
  await act(id, 'accept');
  mock.reply = failure(422, 'not_on_whatsapp');
  await sender.tick();
  const [note] = await notes();
  assert.deepEqual([note.state, note.last_error, note.attempts], ['failed', 'not_on_whatsapp', 1]);
  assert.ok(!JSON.stringify(note).includes(key));
  const seen = await call('GET', '/couple/overview');
  assert.deepEqual([seen.body.guests[0].notice_state, seen.body.guests[0].notice_error], ['failed', 'not_on_whatsapp']);
  assert.ok(!seen.text.includes(key) && !seen.text.includes('secret detail'));
});

test('a passing trouble is tried again later, and given up after eight attempts', async () => {
  const { id } = await rsvp();
  await act(id, 'accept');
  mock.reply = failure(503, 'unavailable');
  await sender.tick();
  let [note] = await notes();
  assert.deepEqual([note.state, note.last_error, note.attempts], ['queued', 'unavailable', 1]);
  assert.ok(note.next_try - Date.now() > 30_000);
  await sender.tick(); // not due yet
  assert.equal(mock.calls.length, 1);
  mock.reply = failure(429, 'rate_limited', { 'retry-after': '7200' });
  await db.query('update notifications set next_try = now()');
  await sender.tick();
  [note] = await notes();
  assert.ok(note.next_try - Date.now() > 7_000_000, 'Retry-After is honoured');
  mock.reply = failure(409, 'number_disconnected');
  await db.query('update notifications set next_try = now(), attempts = 7');
  await sender.tick();
  [note] = await notes();
  assert.deepEqual([note.state, note.last_error, note.attempts], ['failed', 'number_disconnected', 8]);
});

test('no answer from NKUL at all is tried again', async () => {
  const lost = await start({ nkulKey: key, nkulUrl: 'http://127.0.0.1:1/v1', nkulEveryMs: 0 });
  await act((await rsvp()).id, 'accept');
  await lost.get(NkulService).tick();
  const [note] = await notes();
  assert.deepEqual([note.state, note.last_error], ['queued', 'network']);
  await lost.close();
});

test('two copies of the API never send the same message twice', async () => {
  const twin = await start({ nkulKey: key, nkulUrl: `http://127.0.0.1:${server.address().port}/v1`, nkulEveryMs: 0 });
  await act((await rsvp()).id, 'accept');
  await Promise.all([sender.tick(), twin.get(NkulService).tick()]);
  assert.equal(mock.calls.length, 1);
  await twin.close();
});

test('a decision sends at once when the timer is on, without making the page wait', async () => {
  const live = await start({ nkulKey: key, nkulUrl: `http://127.0.0.1:${server.address().port}/v1`, nkulEveryMs: 60_000 });
  const { id } = await rsvp();
  assert.equal((await call('POST', `/couple/guests/${id}/accept`, undefined, me, at(live))).status, 200);
  for (let i = 0; i < 100 && (await notes())[0].state !== 'sent'; i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal((await notes())[0].state, 'sent');
  await live.close();
});

test('without a key the messages wait', async () => {
  const plain = await start();
  const { id } = await rsvp();
  assert.equal((await call('POST', `/couple/guests/${id}/accept`, undefined, me, at(plain))).status, 200);
  await plain.get(NkulService).tick();
  assert.deepEqual((await notes()).map((r) => [r.state, r.attempts]), [['queued', 0]]);
  assert.equal(mock.calls.length, 0);
  await plain.close();
});

test('deleting a guest removes their messages', async () => {
  const { id } = await rsvp();
  await act(id, 'accept');
  assert.equal((await call('DELETE', `/couple/guests/${id}`)).status, 204);
  assert.equal((await notes()).length, 0);
});

test('the settings refuse a plain http NKUL elsewhere, without repeating it', () => {
  const before = { ...process.env };
  Object.assign(process.env, { DATABASE_URL: url, COUPLE_PASSWORD: password, SESSION_SECRET: 's'.repeat(40), PUBLIC_ORIGIN: origin, PORT: '8080' });
  try {
    delete process.env.NKUL_URL; delete process.env.NKUL_API_KEY;
    assert.deepEqual([readConfig().nkulUrl, readConfig().nkulKey], ['https://nkul.helonyxe.com/v1', '']);
    for (const bad of ['http://elsewhere.test/v1', 'nonsense', 'ftp://localhost']) {
      process.env.NKUL_URL = bad;
      assert.throws(readConfig, (e) => e.message === 'NKUL_URL must be an https address');
    }
    process.env.NKUL_URL = 'http://localhost:9000/v1/';
    assert.equal(readConfig().nkulUrl, 'http://localhost:9000/v1');
  } finally { process.env = before; }
});

test('the migration sorts out the guests already saved', async () => {
  await db.query('drop schema public cascade; create schema public');
  await db.query(await readFile(new URL('../migrations/001_init.sql', import.meta.url), 'utf8'));
  await db.query(`insert into guests (name, attending, guests, source) values ('Oui', true, 2, 'site'), ('Non', false, 0, 'site')`);
  await db.query('create table schema_migrations (name text primary key, checksum text not null, applied_at timestamptz not null default now())');
  const { createHash } = await import('node:crypto');
  const first = await readFile(new URL('../migrations/001_init.sql', import.meta.url), 'utf8');
  await db.query('insert into schema_migrations (name, checksum) values ($1, $2)', ['001_init.sql', createHash('sha256').update(first).digest('hex')]);
  const lines = [];
  await migrate(url, (l) => lines.push(l));
  assert.deepEqual(lines, ['applied 002_approval.sql', 'database is up to date']);
  assert.deepEqual((await db.query('select name, status from guests order by name')).rows, [{ name: 'Non', status: 'not_coming' }, { name: 'Oui', status: 'accepted' }]);
});

const couple = { name: 'Papa Jean', phone: '+237677000000', attending: true, guests: 2 };
const until = async (done) => { for (let i = 0; i < 200 && !done(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(done()); };
/** NKUL keeps the caller waiting until the test lets go. */
const hang = () => { let release; const wait = new Promise((r) => { release = r; }); mock.reply = () => wait; return () => release(accepted()); };
const twinSender = () => start({ nkulKey: key, nkulUrl: `http://127.0.0.1:${server.address().port}/v1`, nkulEveryMs: 0 });
const stored = async (id) => (await db.query('select ceremony from guest_ceremonies where guest_id = $1', [id])).rows.length;

test('ceremonies are no longer asked: whoever comes comes to everything', async () => {
  const { ceremonies, ...bare } = answer;
  const { id, status } = await rsvp({ ...bare, ceremonies: undefined });
  assert.equal(status, 'pending');
  assert.equal(await stored(id), 4);
  const { guests: [g], summary } = await overview();
  assert.ok(!('ceremonies' in g) && !('ceremonies' in summary));
  await rsvp({ ceremonies: ['brunch'], attending: false }); // an old page may still send anything
  assert.equal(await stored(id), 0);
  const made = await call('POST', '/couple/guests', couple);
  assert.equal(made.status, 201);
  assert.equal(await stored(made.body.id), 4);
  assert.equal((await call('PUT', `/couple/guests/${made.body.id}`, { ...couple, guests: 3, ceremonies: [] })).status, 200);
  assert.equal(await stored(made.body.id), 4);
});

test('the Excel file has no column per ceremony', async () => {
  await call('POST', '/couple/guests', couple);
  const file = Buffer.from(await (await fetch(base + '/couple/guests.xlsx', { headers: me })).arrayBuffer());
  // An .xlsx is a zip: read the size of each entry from its central directory, then inflate it.
  let xml = '';
  for (let at = file.indexOf('PK\x01\x02'); at >= 0; at = file.indexOf('PK\x01\x02', at + 4)) {
    const method = file.readUInt16LE(at + 10), size = file.readUInt32LE(at + 20), local = file.readUInt32LE(at + 42);
    const data = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
    const part = file.subarray(data, data + size);
    xml += (method ? inflateRawSync(part) : part).toString();
  }
  const heads = ['Nom', 'Téléphone', 'Statut', 'Présent', 'Personnes', 'Mot pour les mariés', 'Dernière réponse', 'Total (acceptés)'];
  for (const head of heads) assert.ok(xml.includes(head), head);
  assert.doesNotMatch(xml, /Gala nuptial|Célébration civile|Bénédiction|Mariage traditionnel/);
});

test('the code from before this feature can still write to the new tables', async () => {
  const insert = async (attending) => (await db.query(`insert into guests (name, attending, guests, source) values ('Ancien', $1, $2, 'site') returning id, status`, [attending, attending ? 2 : 0])).rows[0];
  const set = async (id, attending) => (await db.query('update guests set attending = $2, guests = $3 where id = $1 returning status', [id, attending, attending ? 1 : 0])).rows[0].status;
  const yes = await insert(true), no = await insert(false);
  assert.deepEqual([yes.status, no.status], ['pending', 'not_coming']);
  assert.equal(await set(yes.id, false), 'not_coming');
  assert.equal(await set(yes.id, true), 'pending');
  await db.query(`update guests set status = 'accepted' where id = $1`, [yes.id]);
  assert.equal(await set(yes.id, true), 'accepted', 'attending unchanged, status kept');
  assert.equal(await set(no.id, true), 'pending');
});

test('a decision or a correction on an answer that changed meanwhile is refused', async () => {
  const { id } = await rsvp();
  const old = (await overview()).guests[0].updated_at;
  await rsvp({ guests: 5 });
  for (const [what, body] of [['accept', { seen: old }], ['decline', { seen: old, notify: true }]]) {
    const r = await act(id, what, body);
    assert.deepEqual([r.status, r.body.message], [409, 'This answer changed since you opened it'], what);
  }
  const put = (seen) => call('PUT', `/couple/guests/${id}`, { ...couple, phone: answer.phone, seen });
  assert.equal((await put(old)).status, 409);
  assert.deepEqual((await db.query('select name, status from guests')).rows, [{ name: answer.name, status: 'pending' }]);
  assert.equal((await notes()).length, 0);

  const now = (await overview()).guests[0].updated_at;
  assert.equal((await act(id, 'accept', { seen: now })).status, 200);
  assert.equal((await act(id, 'accept', { seen: now })).status, 200, 'a double click');
  assert.equal((await act(id, 'decline', { seen: now.replace('Z', '+00:00'), notify: false })).status, 200, 'the same instant, written otherwise');
  const edited = await put(now);
  assert.equal(edited.status, 200);
  assert.equal((await put(now)).status, 409, 'the correction moved it on');
  assert.equal((await act(id, 'accept', { seen: edited.body.updated_at })).status, 200);
  for (const seen of ['yesterday', 5, null]) assert.equal((await act(id, 'accept', { seen })).status, 400, String(seen));
});

test('the message states the name, party and language the guest has when it leaves', async () => {
  const { id } = await rsvp();
  await act(id, 'accept');
  await rsvp({ name: 'Marie Ngono Ebela', guests: 1, lang: 'en' });
  await sender.tick();
  const [first] = await notes();
  assert.match(mock.calls[0].body.text, /^Hello Marie Ngono Ebela,[\s\S]*for 1 guest\./);
  assert.equal(first.body, mock.calls[0].body.text);
  await call('PUT', `/couple/guests/${id}`, { ...couple, name: 'Mme Ebela', phone: answer.phone, guests: 3 });
  await act(id, 'resend');
  assert.match((await notes())[1].body, /^Hello Mme Ebela,[\s\S]*for 3 guests\./);
});

test('a name cannot carry a link or formatting into the message', async () => {
  const names = [['*Gagnez* https://evil.example/x', 'Bonjour Gagnez,'], ['- _Paul_ www.evil.test ~`>', 'Bonjour Paul,'], ['htt*ps://evil.example', 'Bonjour,'], ['Jean-Paul', 'Bonjour Jean-Paul,'],
    ['evil.example/gagner', 'Bonjour,'], ['wa.me/237600000000', 'Bonjour,'], ['ht\u200dtps://evil.example', 'Bonjour,'], ['*Gagnez*', 'Bonjour Gagnez,'], ['www.x.com', 'Bonjour,'], ['Mme.Ngono', 'Bonjour Mme.Ngono,'], ['Dr.Paul Essomba', 'Bonjour Dr.Paul Essomba,'], ['pay.me', 'Bonjour,'],
    ['Paul t.me/gagner bit.ly evil.co\u200dm', 'Bonjour Paul,'], ['@237600000000 Rose', 'Bonjour Rose,'], ['Rose +237 600-00-00-00', 'Bonjour Rose,'], ['J. P. Essomba', 'Bonjour J. P. Essomba,']];
  for (const [i, [name, greeting]] of names.entries()) {
    const { id } = await rsvp({ name, phone: `+2376900001${10 + i}` });
    await act(id, i % 2 ? 'decline' : 'accept');
    await sender.tick();
    assert.equal(mock.calls[i].body.text.split('\n')[0], greeting);
  }
  assert.ok((await overview()).guests.some((g) => g.name === '*Gagnez* https://evil.example/x'));
});

test('a refused key keeps the messages waiting and warns once', async () => {
  const warnings = [], { warn } = sender.log;
  sender.log.warn = (line) => warnings.push(line);
  try {
    await act((await rsvp()).id, 'accept');
    for (const [status, code] of [[401, 'unauthorized'], [403, 'forbidden']]) {
      mock.reply = failure(status, 'invalid_request');
      await db.query('update notifications set next_try = now(), attempts = 7');
      await sender.tick();
      const [note] = await notes();
      assert.deepEqual([note.state, note.last_error, note.attempts], ['queued', code, 8]);
      const wait = note.next_try - Date.now();
      assert.ok(wait > 800_000 && wait <= 900_000, 'a corrected key is tried within a quarter of an hour');
    }
    assert.equal(warnings.length, 1);
    assert.ok(!warnings[0].includes(key) && !warnings[0].includes('secret detail'));
  } finally { sender.log.warn = warn; }
});

test('a hanging NKUL holds up neither a delete nor another copy', async () => {
  const { id } = await rsvp();
  await act(id, 'accept');
  const release = hang(), twin = await twinSender();
  const sending = sender.tick();
  try {
    await until(() => mock.calls.length === 1);
    assert.ok((await notes())[0].next_try > new Date(), 'leased');
    await twin.get(NkulService).tick();
    assert.equal(mock.calls.length, 1);
    const gone = await Promise.race([call('DELETE', `/couple/guests/${id}`), new Promise((r) => setTimeout(r, 2_000, { status: 'still waiting' }))]);
    assert.equal(gone.status, 204);
  } finally { release(); await sending; await twin.close(); }
  assert.equal((await notes()).length, 0);
});

test('a message whose sender died is taken again when the lease runs out', async () => {
  await act((await rsvp()).id, 'accept');
  const release = hang(), sending = sender.tick();
  let lease;
  try {
    await until(() => mock.calls.length === 1);
    [{ next_try: lease }] = await notes();
  } finally { release(); await sending; }
  assert.ok(lease - Date.now() > 20_000 && lease - Date.now() < 600_000);
});

test('the wait before the next try starts when the call failed', async () => {
  await act((await rsvp()).id, 'accept');
  let failedAt;
  mock.reply = async () => { await new Promise((r) => setTimeout(r, 1_500)); failedAt = Date.now(); return failure(503, 'unavailable')(); };
  await sender.tick();
  assert.ok((await notes())[0].next_try - failedAt > 59_500);
});

test('names and messages are measured as the database measures them', async () => {
  const heart = '\u2764\uFE0F', from = () => ({ 'x-forwarded-for': `10.7.0.${++visitor}` });
  const send = async (path, body) => (await call('POST', path, body, from())).status;
  assert.equal(await send('/rsvp', { ...answer, name: heart.repeat(41) }), 400);
  assert.equal(await send('/rsvp', { ...answer, message: heart.repeat(301) }), 400);
  assert.equal(await send('/messages', { name: heart.repeat(41), message: 'Bravo' }), 400);
  assert.equal(await send('/messages', { name: 'Paul', message: heart.repeat(301) }), 400);
  assert.equal((await call('POST', '/couple/guests', { ...couple, name: heart.repeat(41) })).status, 400);
  assert.equal(await send('/rsvp', { ...answer, name: heart.repeat(40), message: heart.repeat(300) }), 200);
  assert.equal(await send('/messages', { name: heart.repeat(40), message: heart.repeat(300) }), 201);
});

test('a second device cannot undo a decision it has not seen', async () => {
  const { id } = await rsvp();
  assert.equal((await act(id, 'accept', { expect: 'pending' })).status, 200);
  for (const [what, body] of [['decline', { expect: 'pending' }], ['accept', { expect: 'pending' }], ['resend', { expect: 'declined' }]]) {
    const r = await act(id, what, body);
    assert.deepEqual([r.status, r.body.message], [409, 'This answer changed since you opened it'], what);
  }
  assert.equal((await notes()).length, 1);
  assert.equal((await act(id, 'accept', { expect: 'accepted' })).status, 200);
  assert.equal((await notes()).length, 1);
  assert.equal((await act(id, 'resend', { expect: 'accepted' })).status, 200);
  assert.equal((await act(id, 'resend')).status, 200);
  for (const expect of ['not_coming', 'yes', null]) for (const what of ['accept', 'decline', 'resend'])
    assert.equal((await act(id, what, { expect })).status, 400, `${what} ${expect}`);
  assert.equal((await act(id, 'decline', { expect: 'accepted' })).status, 200);
});

test('a retry says the same words under the same key; sending again writes them anew', async () => {
  const { id } = await rsvp();
  await act(id, 'accept');
  mock.reply = failure(503, 'unavailable');
  await sender.tick();
  await rsvp({ name: 'Marie Ebela' });
  await db.query('update notifications set next_try = now()');
  mock.reply = accepted;
  await sender.tick();
  const [first, again] = mock.calls;
  assert.equal(again.body.text, first.body.text);
  assert.equal(again.headers['idempotency-key'], first.headers['idempotency-key']);
  await act(id, 'resend');
  await sender.tick();
  assert.match(mock.calls[2].body.text, /^Bonjour Marie Ebela,/);
  assert.notEqual(mock.calls[2].headers['idempotency-key'], first.headers['idempotency-key']);
});

test('a sender that died after calling NKUL leaves the words frozen', async () => {
  const { id } = await rsvp();
  await act(id, 'accept');
  const release = hang(), sending = sender.tick();
  try {
    await until(() => mock.calls.length === 1);
    await rsvp({ name: 'Marie Ebela' });
    await db.query('update notifications set next_try = now()'); // the lease ran out, no result was written
    mock.reply = accepted;
    const twin = await twinSender();
    await twin.get(NkulService).tick();
    await twin.close();
    assert.equal(mock.calls[1].body.text, mock.calls[0].body.text);
  } finally { release(); await sending; }
});

test('a silent decision cancels the message still waiting', async () => {
  const { id } = await rsvp();
  await act(id, 'decline');
  await rsvp({ attending: false });
  await rsvp();
  await act(id, 'decline', { notify: false });
  await sender.tick();
  assert.equal(mock.calls.length, 0);
  assert.deepEqual((await notes()).map((r) => [r.state, r.last_error]), [['failed', 'superseded']]);
  await act(id, 'accept');
  await act(id, 'decline'); // waiting
  await act(id, 'decline', { notify: false }); // already declined, now without a word
  await sender.tick();
  assert.equal(mock.calls.length, 0);
  assert.ok((await notes()).every((r) => r.state === 'failed'));
});

test('the couple password only needs six characters, and no other rule', () => {
  const env = { DATABASE_URL: 'postgresql://x', SESSION_SECRET: 's'.repeat(40), PUBLIC_ORIGIN: 'https://wedding.test' };
  const was = { ...process.env };
  try {
    Object.assign(process.env, env, { COUPLE_PASSWORD: 'abc123' });
    assert.equal(readConfig().couplePassword, 'abc123');
    process.env.COUPLE_PASSWORD = 'amour';
    assert.throws(() => readConfig(), /COUPLE_PASSWORD is missing or shorter than 6/);
  } finally { for (const k of Object.keys(env).concat('COUPLE_PASSWORD')) { if (k in was) process.env[k] = was[k]; else delete process.env[k]; } }
});
