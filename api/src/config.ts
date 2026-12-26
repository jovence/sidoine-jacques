export interface Config {
  databaseUrl: string;
  couplePassword: string;
  sessionSecret: string;
  publicOrigin: string;
  port: number;
  trustProxy: number;
  /** WhatsApp sending. Without a key the messages stay queued. */
  nkulUrl?: string;
  nkulKey?: string;
  /** Pause between two messages. Not a setting: the tests set 0 to send by hand. */
  nkulEveryMs?: number;
}

export const NKUL_URL = 'https://nkul.helonyxe.com/v1';

/** The key travels with every call, so plain http is only for a server on this computer. */
function nkulUrl(): string {
  const value = (process.env.NKUL_URL || NKUL_URL).replace(/\/+$/, '');
  let address: URL | undefined;
  try { address = new URL(value); } catch { /* reported below, without the value */ }
  if (!address || !(address.protocol === 'https:' || (address.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(address.hostname))))
    throw new Error('NKUL_URL must be an https address');
  return value;
}

function need(name: string, min = 1): string {
  const value = process.env[name] ?? '';
  if (value.length < min) throw new Error(`${name} is missing${min > 1 ? ` or shorter than ${min} characters` : ''}`);
  return value;
}

function whole(name: string, fallback: number): number {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a whole number`);
  return value;
}

export const databaseUrl = () => need('DATABASE_URL');

/** sslmode=require means what it means for psql and pg_dump: encrypted, certificate not checked. verify-full checks it. */
export function connection(url: string) {
  const address = new URL(url);
  if (address.searchParams.get('sslmode') !== 'require') return { connectionString: url };
  address.searchParams.delete('sslmode');
  return { connectionString: address.href, ssl: { rejectUnauthorized: false } };
}

/** Read once at start. A missing setting stops the program with its name, never its value. */
export function readConfig(): Config {
  const origin = need('PUBLIC_ORIGIN');
  if (!/^https?:\/\/[^/]+$/.test(origin)) throw new Error('PUBLIC_ORIGIN must look like https://example.com, with no path and no final slash');
  return {
    databaseUrl: databaseUrl(),
    couplePassword: need('COUPLE_PASSWORD', 12),
    sessionSecret: need('SESSION_SECRET', 32),
    publicOrigin: origin,
    port: whole('PORT', 8080),
    trustProxy: whole('TRUST_PROXY', 1),
    nkulUrl: nkulUrl(),
    nkulKey: process.env.NKUL_API_KEY ?? '',
  };
}

export const CONFIG = Symbol('CONFIG');
