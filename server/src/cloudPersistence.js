import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const { Pool } = pg;

const SQLITE_MAGIC = Buffer.from('SQLite format 3\0', 'utf8');

function resolveDatabaseUrl() {
  const raw =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    '';
  return raw.trim();
}

function sanitizeConnectionString(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    // Neon's default copy string sometimes appends channel_binding=require which can
    // fail with certain pg/TLS combinations; sslmode=require is already enforced via ssl option.
    if (parsed.searchParams.has('channel_binding')) {
      parsed.searchParams.delete('channel_binding');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function buildSslOption(rawUrl) {
  const lower = rawUrl.toLowerCase();
  if (lower.includes('sslmode=disable')) return false;
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
      return false;
    }
  } catch {
    // ignore URL parse error and default to TLS
  }
  return { rejectUnauthorized: false };
}

function isValidSqliteBuffer(buf) {
  return Buffer.isBuffer(buf) && buf.length > 4096 && buf.subarray(0, 16).equals(SQLITE_MAGIC);
}

let pool = null;
let enabled = false;
let connected = false;
let restoredFromCloud = false;
let lastSyncedAt = null;
let lastSyncSizeBytes = 0;
let lastError = null;

let registeredDb = null;
let registeredDbPath = null;
let syncTimer = null;
let syncInFlight = null;
let syncDirty = false;

export function isCloudPersistenceEnabled() {
  return enabled && Boolean(pool);
}

export function getCloudPersistenceStatus() {
  return {
    mode: enabled ? 'postgres' : 'local',
    connected,
    restoredFromCloud,
    lastSyncedAt,
    lastSyncSizeBytes,
    lastError,
  };
}

async function initPoolAndSchema() {
  const rawUrl = resolveDatabaseUrl();
  if (!rawUrl) {
    enabled = false;
    connected = false;
    return false;
  }

  enabled = true;
  if (!pool) {
    pool = new Pool({
      connectionString: sanitizeConnectionString(rawUrl),
      max: 3,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
      ssl: buildSslOption(rawUrl),
    });
    pool.on('error', (err) => {
      lastError = err.message;
      console.error('[CloudDB] Pool background error:', err.message);
    });
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS cloud_db_snapshots (
      slot TEXT PRIMARY KEY,
      data BYTEA NOT NULL,
      size_bytes INTEGER NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS cloud_uploads (
      filename TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
      data BYTEA NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  connected = true;
  lastError = null;
  return true;
}

export async function restoreDbFromCloud(dbPath) {
  const rawUrl = resolveDatabaseUrl();
  if (!rawUrl) {
    console.log('[CloudDB] DATABASE_URL not set -> running in local SQLite mode.');
    return { mode: 'local', restored: false };
  }

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await initPoolAndSchema();
      const result = await pool.query(
        `SELECT slot, data, size_bytes, updated_at
         FROM cloud_db_snapshots
         WHERE slot IN ('latest', 'prev')
         ORDER BY CASE slot WHEN 'latest' THEN 0 ELSE 1 END`
      );

      for (const row of result.rows) {
        const buf = Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data);
        if (!isValidSqliteBuffer(buf)) {
          console.warn(`[CloudDB] Skipping invalid snapshot in slot=${row.slot}`);
          continue;
        }
        const dir = path.dirname(dbPath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const tmpPath = `${dbPath}.restore`;
        fs.writeFileSync(tmpPath, buf);
        fs.rmSync(`${dbPath}-wal`, { force: true });
        fs.rmSync(`${dbPath}-shm`, { force: true });
        fs.renameSync(tmpPath, dbPath);

        restoredFromCloud = true;
        lastSyncedAt = row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString();
        lastSyncSizeBytes = buf.length;
        console.log(
          `[CloudDB] Restored SQLite snapshot from PostgreSQL (slot=${row.slot}, ${(buf.length / 1024).toFixed(1)} KB).`
        );
        return { mode: 'postgres', restored: true };
      }

      console.log('[CloudDB] Connected to PostgreSQL (no prior snapshot found, will upload initial DB).');
      return { mode: 'postgres', restored: false };
    } catch (err) {
      lastError = err.message;
      connected = false;
      console.error(`[CloudDB] Restore attempt ${attempt}/${maxAttempts} failed:`, err.message);
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
  }

  console.warn('[CloudDB] Proceeding with local SQLite after PostgreSQL restore retries failed.');
  return { mode: 'postgres', restored: false };
}

export function registerDbForCloudSync(db, dbPath) {
  registeredDb = db;
  registeredDbPath = dbPath;
}

function createConsistentSnapshotBuffer(db, dbPath) {
  const snapshotPath = path.join(path.dirname(dbPath), `.cloud-snapshot-${process.pid}.db`);
  fs.rmSync(snapshotPath, { force: true });
  const sqlSafePath = snapshotPath.replace(/\\/g, '/').replace(/'/g, "''");
  try {
    db.exec(`VACUUM INTO '${sqlSafePath}'`);
    const buf = fs.readFileSync(snapshotPath);
    if (!isValidSqliteBuffer(buf)) {
      throw new Error('Generated SQLite snapshot failed header validation');
    }
    return buf;
  } finally {
    fs.rmSync(snapshotPath, { force: true });
  }
}

async function performSyncNow() {
  if (!enabled || !registeredDb || !registeredDbPath) return false;

  try {
    if (!connected || !pool) {
      await initPoolAndSchema();
    }

    const buf = createConsistentSnapshotBuffer(registeredDb, registeredDbPath);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`
        INSERT INTO cloud_db_snapshots (slot, data, size_bytes, updated_at)
        SELECT 'prev', data, size_bytes, updated_at
        FROM cloud_db_snapshots
        WHERE slot = 'latest'
        ON CONFLICT (slot) DO UPDATE
        SET data = EXCLUDED.data,
            size_bytes = EXCLUDED.size_bytes,
            updated_at = EXCLUDED.updated_at
      `);
      await client.query(
        `INSERT INTO cloud_db_snapshots (slot, data, size_bytes, updated_at)
         VALUES ('latest', $1, $2, NOW())
         ON CONFLICT (slot) DO UPDATE
         SET data = EXCLUDED.data,
             size_bytes = EXCLUDED.size_bytes,
             updated_at = NOW()`,
        [buf, buf.length]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }

    connected = true;
    lastError = null;
    lastSyncedAt = new Date().toISOString();
    lastSyncSizeBytes = buf.length;
    return true;
  } catch (err) {
    lastError = err.message;
    console.error('[CloudDB] Snapshot sync failed:', err.message);
    return false;
  }
}

export function syncDbToCloudNow() {
  if (!enabled || !registeredDb || !registeredDbPath) {
    return Promise.resolve(false);
  }
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (syncInFlight) {
    syncDirty = true;
    return syncInFlight;
  }

  syncDirty = false;
  syncInFlight = (async () => {
    let ok = await performSyncNow();
    while (syncDirty) {
      syncDirty = false;
      ok = await performSyncNow();
    }
    return ok;
  })().finally(() => {
    syncInFlight = null;
  });

  return syncInFlight;
}

export function scheduleCloudDbSync(delayMs = 600) {
  if (!enabled || !registeredDb) return;
  if (syncInFlight) {
    syncDirty = true;
    return;
  }
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    syncDbToCloudNow().catch(() => {});
  }, delayMs);
}

export async function saveUploadToCloud(filename, mimeType, buffer) {
  if (!enabled) return false;
  if (!connected || !pool) {
    await initPoolAndSchema();
  }
  await pool.query(
    `INSERT INTO cloud_uploads (filename, mime_type, data, size_bytes, created_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (filename) DO UPDATE
     SET mime_type = EXCLUDED.mime_type,
         data = EXCLUDED.data,
         size_bytes = EXCLUDED.size_bytes`,
    [filename, mimeType || 'image/jpeg', buffer, buffer.length]
  );
  return true;
}

export async function getUploadFromCloud(filename) {
  if (!enabled) return null;
  if (!connected || !pool) {
    await initPoolAndSchema();
  }
  const res = await pool.query(
    `SELECT mime_type, data FROM cloud_uploads WHERE filename = $1`,
    [filename]
  );
  if (!res.rows.length) return null;
  const row = res.rows[0];
  return {
    mimeType: row.mime_type || 'application/octet-stream',
    data: Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data),
  };
}

export async function flushAndCloseCloudPersistence() {
  if (!enabled) return;
  try {
    await syncDbToCloudNow();
  } catch (err) {
    console.error('[CloudDB] Final flush failed:', err.message);
  }
  if (pool) {
    await pool.end().catch(() => {});
    pool = null;
  }
}
