import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerDbForCloudSync, restoreDbFromCloud } from './cloudPersistence.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'starmap.db');
await restoreDbFromCloud(dbPath);
export const db = new DatabaseSync(dbPath);
registerDbForCloudSync(db, dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT UNIQUE NOT NULL,
      username TEXT UNIQUE NOT NULL,
      nickname TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT 'linear-gradient(135deg,#38bdf8,#818cf8)',
      bio TEXT DEFAULT '',
      main_world_privacy TEXT NOT NULL DEFAULT 'friends',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS worlds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('main', 'custom')),
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cover_theme TEXT DEFAULT 'nebula-blue',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS world_members (
      world_id INTEGER NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member',
      joined_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      PRIMARY KEY (world_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS markers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      world_id INTEGER NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
      creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      province TEXT NOT NULL,
      city TEXT NOT NULL,
      town TEXT DEFAULT '',
      place_name TEXT NOT NULL,
      lng REAL NOT NULL,
      lat REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'visited' CHECK(status IN ('visited', 'wishlist')),
      visited_at TEXT DEFAULT '',
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS memories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      marker_id INTEGER NOT NULL REFERENCES markers(id) ON DELETE CASCADE,
      world_id INTEGER NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      parent_id INTEGER DEFAULT NULL REFERENCES memories(id) ON DELETE CASCADE,
      reply_to_user_id INTEGER DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
      content TEXT NOT NULL,
      images_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]',
      visit_date TEXT DEFAULT '',
      visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public', 'friends', 'private')),
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS memory_likes (
      memory_id INTEGER NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (memory_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS friendships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      addressee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected')),
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      UNIQUE(requester_id, addressee_id)
    );

    CREATE TABLE IF NOT EXISTS world_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      world_id INTEGER NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS private_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      world_id INTEGER REFERENCES worlds(id) ON DELETE CASCADE,
      marker_id INTEGER REFERENCES markers(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS marker_reactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      marker_id INTEGER NOT NULL REFERENCES markers(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('been_here', 'join_wish', 'sticker')),
      meta TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      UNIQUE(marker_id, user_id, type, meta)
    );

    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      world_id INTEGER NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
      player_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      player_name TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT 'linear-gradient(135deg,#38bdf8,#818cf8)',
      score INTEGER NOT NULL,
      max_score INTEGER NOT NULL DEFAULT 5000,
      avg_distance_km REAL NOT NULL DEFAULT 0,
      rounds_count INTEGER NOT NULL DEFAULT 5,
      title TEXT NOT NULL DEFAULT '',
      details_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS time_capsules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      world_id INTEGER NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
      creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      province TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL,
      town TEXT NOT NULL DEFAULT '',
      place_name TEXT NOT NULL,
      lng REAL NOT NULL,
      lat REAL NOT NULL,
      title TEXT NOT NULL,
      secret_message TEXT NOT NULL,
      unlock_type TEXT NOT NULL CHECK(unlock_type IN ('date', 'wishes')),
      unlock_at TEXT DEFAULT '',
      required_wishes INTEGER NOT NULL DEFAULT 3,
      is_force_opened INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS capsule_wishes (
      capsule_id INTEGER NOT NULL REFERENCES time_capsules(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      wish_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      PRIMARY KEY (capsule_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS wishlist_votes (
      world_id INTEGER NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
      marker_id INTEGER NOT NULL REFERENCES markers(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      PRIMARY KEY (world_id, marker_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_markers_world ON markers(world_id);
    CREATE INDEX IF NOT EXISTS idx_memories_marker ON memories(marker_id);
    CREATE INDEX IF NOT EXISTS idx_world_msg_world ON world_messages(world_id);
    CREATE INDEX IF NOT EXISTS idx_pm_pair ON private_messages(sender_id, receiver_id);
    CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_reactions_marker ON marker_reactions(marker_id);
    CREATE INDEX IF NOT EXISTS idx_quiz_world_score ON quiz_attempts(world_id, score DESC, avg_distance_km ASC);
    CREATE INDEX IF NOT EXISTS idx_capsules_world ON time_capsules(world_id);
    CREATE INDEX IF NOT EXISTS idx_wishlist_votes_world ON wishlist_votes(world_id);
  `);

  // Safe additive column migrations for existing SQLite databases
  try {
    db.exec(`ALTER TABLE worlds ADD COLUMN template TEXT NOT NULL DEFAULT 'default';`);
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN is_guest_quick INTEGER NOT NULL DEFAULT 0;`);
  } catch {
    // column already exists
  }
}

export function generateNextUid() {
  const row = db
    .prepare(
      `SELECT MAX(
         CASE
           WHEN uid GLOB '[0-9]*' THEN CAST(uid AS INTEGER)
           ELSE 100000
         END
       ) AS maxUid FROM users`
    )
    .get();
  let candidate = Math.max(100001, row && row.maxUid ? Number(row.maxUid) + 1 : 100001);
  const checkStmt = db.prepare('SELECT 1 FROM users WHERE uid = ? OR username = ?');
  while (checkStmt.get(String(candidate), String(candidate))) {
    candidate += 1;
  }
  return String(candidate);
}

export function generateWorldCode() {
  for (let i = 0; i < 30; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const exists = db.prepare('SELECT id FROM worlds WHERE code = ?').get(code);
    if (!exists) return code;
  }
  return String(Date.now()).slice(-6);
}

export function areFriends(userA, userB) {
  if (!userA || !userB) return false;
  if (Number(userA) === Number(userB)) return true;
  const row = db
    .prepare(
      `SELECT id FROM friendships
       WHERE status = 'accepted'
         AND ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?))`
    )
    .get(userA, userB, userB, userA);
  return Boolean(row);
}

export function getFriendIds(userId) {
  const rows = db
    .prepare(
      `SELECT CASE WHEN requester_id = ? THEN addressee_id ELSE requester_id END AS fid
       FROM friendships
       WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)`
    )
    .all(userId, userId, userId);
  return rows.map((r) => Number(r.fid));
}

export function canAccessWorld(world, viewerId) {
  if (!world) return { allowed: false, reason: '世界不存在' };
  if (world.type === 'custom') {
    const isMember = db
      .prepare('SELECT 1 FROM world_members WHERE world_id = ? AND user_id = ?')
      .get(world.id, viewerId);
    if (isMember) return { allowed: true, canEdit: true };
    return { allowed: false, reason: '请先通过世界 ID 码加入该自定义世界' };
  }
  // Main world privacy
  if (Number(world.owner_id) === Number(viewerId)) {
    return { allowed: true, canEdit: true };
  }
  const owner = db.prepare('SELECT main_world_privacy FROM users WHERE id = ?').get(world.owner_id);
  const privacy = owner?.main_world_privacy || 'friends';
  const friend = areFriends(world.owner_id, viewerId);
  if (privacy === 'private') {
    return { allowed: false, reason: '对方的主世界已设为仅自己可见' };
  }
  if (privacy === 'friends' && !friend) {
    return { allowed: false, reason: '对方的主世界仅好友可见，请先添加好友' };
  }
  // Per user requirement: friends can also drop markers in a friend's main world (踩空间留脚印)
  return { allowed: true, canEdit: friend };
}

export function createNotification({ userId, actorId, worldId = null, markerId = null, type, title, body = '' }) {
  if (!userId || Number(userId) === Number(actorId)) return null;
  const stmt = db.prepare(
    `INSERT INTO notifications (user_id, actor_id, world_id, marker_id, type, title, body)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const res = stmt.run(userId, actorId ?? null, worldId, markerId, type, title, body);
  return Number(res.lastInsertRowid);
}
