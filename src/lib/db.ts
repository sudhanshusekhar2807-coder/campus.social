import dns from "dns";
import { Pool, PoolClient, QueryResultRow } from "pg";
import { attachDatabasePool } from "@vercel/functions";

declare global {
  var __ccSocialPool: Pool | undefined;
  var __ccSocialPoolPromise: Promise<Pool> | undefined;
}

async function resolvePoolConfig(connectionString: string) {
  const url = new URL(connectionString);
  const hostname = url.hostname;

  try {
    await dns.promises.lookup(hostname);
    return { connectionString };
  } catch {
    const resolver = new dns.Resolver();
    resolver.setServers(["1.1.1.1", "8.8.8.8"]);
    const addrs = await new Promise<string[]>((resolve, reject) => {
      resolver.resolve4(hostname, (err, ips) => {
        if (err || !ips?.length) reject(err ?? new Error(`Failed to resolve ${hostname}`));
        else resolve(ips);
      });
    });

    return {
      host: addrs[0],
      port: Number(url.port || 5432),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, ""),
      ssl: { rejectUnauthorized: true, servername: hostname },
    };
  }
}

async function getPool(): Promise<Pool> {
  if (globalThis.__ccSocialPool) return globalThis.__ccSocialPool;
  if (!globalThis.__ccSocialPoolPromise) {
    globalThis.__ccSocialPoolPromise = (async () => {
      const connectionString = process.env.DATABASE_URL;
      if (!connectionString) {
        throw new Error("DATABASE_URL is not configured.");
      }
      const config = await resolvePoolConfig(connectionString);
      const pool = new Pool({
        ...config,
        max: 10,
        idleTimeoutMillis: 30_000,
      });
      attachDatabasePool(pool);
      globalThis.__ccSocialPool = pool;
      return pool;
    })().catch((err) => {
      globalThis.__ccSocialPoolPromise = undefined;
      throw err;
    });
  }
  return globalThis.__ccSocialPoolPromise;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const pool = await getPool();
  const result = await pool.query<T>(text, params);
  return result.rows;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = await getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
