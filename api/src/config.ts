export interface Config {
  databaseUrl: string;
  couplePassword: string;
  sessionSecret: string;
  publicOrigin: string;
  port: number;
  trustProxy: number;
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
  };
}

export const CONFIG = Symbol('CONFIG');
