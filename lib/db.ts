import { createClient, type Client, type InValue } from "@libsql/client";

/**
 * One libSQL client per process. Turso is HTTP-based, so this is safe in
 * serverless functions; the schema is created lazily and exactly once.
 */
const globalForDb = globalThis as unknown as {
  __mediaiDb?: Client;
  __mediaiSchema?: Promise<void>;
};

function makeClient(): Client {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url) {
    throw new Error("TURSO_DATABASE_URL is not set");
  }
  return createClient({ url, authToken });
}

/**
 * Built on first use, not on import. Importing this module used to construct
 * the client immediately, which turned a missing TURSO_DATABASE_URL into a
 * module-load crash in every route that transitively imported it — including
 * ones that never touch the database.
 */
export function getDb(): Client {
  const existing = globalForDb.__mediaiDb;
  if (existing) return existing;
  const client = makeClient();
  globalForDb.__mediaiDb = client;
  return client;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT,
    password_hash TEXT,
    locale TEXT NOT NULL DEFAULT 'en',
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash)`,
  `CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    locale TEXT NOT NULL DEFAULT 'en',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, updated_at DESC)`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    triage_json TEXT,
    sources_json TEXT,
    provider TEXT,
    degraded INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS triage_records (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    symptoms_json TEXT NOT NULL,
    urgency TEXT NOT NULL,
    red_flags_json TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_triage_user ON triage_records(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS saved_articles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    source TEXT NOT NULL,
    external_id TEXT NOT NULL,
    title TEXT NOT NULL,
    authors TEXT,
    journal TEXT,
    year INTEGER,
    url TEXT NOT NULL,
    abstract TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, source, external_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_saved_user ON saved_articles(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS cabinet_items (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    drug_name TEXT NOT NULL,
    dose_text TEXT,
    start_date TEXT,
    end_date TEXT,
    notes TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_cabinet_user ON cabinet_items(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS reminders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    cabinet_item_id TEXT,
    title TEXT NOT NULL,
    time_of_day TEXT NOT NULL,
    days_json TEXT NOT NULL,
    taken_log_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS quota_ledger (
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    day TEXT NOT NULL,
    requests INTEGER NOT NULL DEFAULT 0,
    tokens INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (provider, model, day)
  )`,
  `CREATE TABLE IF NOT EXISTS circuit_breakers (
    provider TEXT PRIMARY KEY,
    failures INTEGER NOT NULL DEFAULT 0,
    opened_at TEXT,
    state TEXT NOT NULL DEFAULT 'closed'
  )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    window_start INTEGER NOT NULL,
    count INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ai_cache (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ai_cache_created ON ai_cache(created_at)`,
];

export function ensureSchema(): Promise<void> {
  if (!globalForDb.__mediaiSchema) {
    globalForDb.__mediaiSchema = (async () => {
      for (const sql of SCHEMA) {
        await getDb().execute(sql);
      }
    })().catch((err) => {
      globalForDb.__mediaiSchema = undefined;
      throw err;
    });
  }
  return globalForDb.__mediaiSchema;
}

export async function query<T = Record<string, unknown>>(
  sql: string,
  args: InValue[] = []
): Promise<T[]> {
  await ensureSchema();
  const result = await getDb().execute({ sql, args });
  // libSQL rows are class instances; spread them so they stay serializable
  // when passed from Server Components to Client Components.
  return result.rows.map((row) => ({ ...row }) as unknown as T);
}

export async function execute(sql: string, args: InValue[] = []) {
  await ensureSchema();
  return getDb().execute({ sql, args });
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function dayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
