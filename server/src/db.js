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

    CREATE TABLE IF NOT EXISTS main_world_blocks (
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      PRIMARY KEY (owner_id, blocked_user_id)
    );

    CREATE TABLE IF NOT EXISTS world_allowed_users (
      world_id INTEGER NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      PRIMARY KEY (world_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS marker_visibility_users (
      marker_id INTEGER NOT NULL REFERENCES markers(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL CHECK(mode IN ('allow', 'exclude')),
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      PRIMARY KEY (marker_id, user_id, mode)
    );

    CREATE TABLE IF NOT EXISTS world_likes (
      world_id INTEGER NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      PRIMARY KEY (world_id, user_id)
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
    CREATE INDEX IF NOT EXISTS idx_main_world_blocks_owner ON main_world_blocks(owner_id);
    CREATE INDEX IF NOT EXISTS idx_world_allowed_users_world ON world_allowed_users(world_id);
    CREATE INDEX IF NOT EXISTS idx_marker_vis_users_marker ON marker_visibility_users(marker_id);
    CREATE INDEX IF NOT EXISTS idx_world_likes_world ON world_likes(world_id);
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
  try {
    db.exec(`ALTER TABLE worlds ADD COLUMN privacy TEXT NOT NULL DEFAULT 'public';`);
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT '';`);
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN cover_url TEXT NOT NULL DEFAULT '';`);
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN marker_icon TEXT NOT NULL DEFAULT '';`);
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE users ADD COLUMN marker_color TEXT NOT NULL DEFAULT '';`);
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE markers ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';`);
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE worlds ADD COLUMN share_to_plaza INTEGER NOT NULL DEFAULT 0;`);
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE worlds ADD COLUMN plaza_published_at TEXT NOT NULL DEFAULT '';`);
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE worlds ADD COLUMN plaza_tagline TEXT NOT NULL DEFAULT '';`);
  } catch {
    // column already exists
  }
  try {
    db.exec(`ALTER TABLE worlds ADD COLUMN plaza_cover_url TEXT NOT NULL DEFAULT '';`);
  } catch {
    // column already exists
  }
}

export const MARKER_ICON_KEYS = [
  'star4',
  'moon',
  'compass',
  'diamond',
  'spark',
  'orbit',
  'crystal',
  'crown',
  'star5',
  'flame',
  'heart',
  'feather',
];

export const MARKER_COLOR_HEXES = [
  '#fbbf24',
  '#f472b6',
  '#34d399',
  '#38bdf8',
  '#a78bfa',
  '#fb923c',
  '#22d3ee',
  '#fb7185',
  '#e879f9',
  '#4ade80',
  '#818cf8',
  '#facc15',
];

export function getDefaultUserMarkerStyle(uidOrId) {
  const raw = String(uidOrId ?? '100001');
  let n = 0;
  if (/^\d+$/.test(raw)) {
    const num = Number(raw);
    n = num >= 100001 ? num - 100001 : num;
  } else {
    for (let i = 0; i < raw.length; i++) {
      n = (n * 31 + raw.charCodeAt(i)) >>> 0;
    }
  }
  const iconIdx = ((n % MARKER_ICON_KEYS.length) + MARKER_ICON_KEYS.length) % MARKER_ICON_KEYS.length;
  const cycle = Math.floor(n / MARKER_ICON_KEYS.length);
  const colorIdx =
    (((n + cycle * 5) % MARKER_COLOR_HEXES.length) + MARKER_COLOR_HEXES.length) %
    MARKER_COLOR_HEXES.length;
  return {
    markerIcon: MARKER_ICON_KEYS[iconIdx],
    markerColor: MARKER_COLOR_HEXES[colorIdx],
  };
}

export function resolveUserMarkerStyle(userRow) {
  const fallback = getDefaultUserMarkerStyle(userRow?.uid || userRow?.id || '100001');
  const icon = MARKER_ICON_KEYS.includes(userRow?.marker_icon)
    ? userRow.marker_icon
    : fallback.markerIcon;
  const color =
    typeof userRow?.marker_color === 'string' && /^#[0-9a-fA-F]{6}$/.test(userRow.marker_color)
      ? userRow.marker_color
      : fallback.markerColor;
  return { markerIcon: icon, markerColor: color };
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

export function getMutualFriends(userA, userB) {
  if (!userA || !userB || Number(userA) === Number(userB)) return [];
  const friendsA = new Set(getFriendIds(userA));
  const friendsB = getFriendIds(userB);
  const mutualIds = friendsB.filter(
    (fid) => fid !== Number(userA) && fid !== Number(userB) && friendsA.has(fid)
  );
  if (mutualIds.length === 0) return [];
  const placeholders = mutualIds.map(() => '?').join(',');
  return db
    .prepare(
      `SELECT id, uid, nickname, avatar_color, avatar_url
       FROM users
       WHERE id IN (${placeholders})
       ORDER BY nickname ASC`
    )
    .all(...mutualIds)
    .map((u) => ({
      id: Number(u.id),
      uid: u.uid,
      nickname: u.nickname,
      avatarColor: u.avatar_color,
      avatarUrl: u.avatar_url || '',
    }));
}

export function getMutualFriendCount(userA, userB) {
  if (!userA || !userB || Number(userA) === Number(userB)) return 0;
  const friendsA = new Set(getFriendIds(userA));
  let count = 0;
  for (const fid of getFriendIds(userB)) {
    if (fid !== Number(userA) && fid !== Number(userB) && friendsA.has(fid)) {
      count += 1;
    }
  }
  return count;
}

export function isBlockedFromMainWorld(ownerId, viewerId) {
  if (!ownerId || !viewerId || Number(ownerId) === Number(viewerId)) return false;
  const row = db
    .prepare('SELECT 1 FROM main_world_blocks WHERE owner_id = ? AND blocked_user_id = ?')
    .get(ownerId, viewerId);
  return Boolean(row);
}

export function getBlockedMainWorldUserIds(ownerId) {
  if (!ownerId) return [];
  return db
    .prepare('SELECT blocked_user_id FROM main_world_blocks WHERE owner_id = ? ORDER BY created_at DESC')
    .all(ownerId)
    .map((r) => Number(r.blocked_user_id));
}

export function getCustomWorldAllowedUserIds(worldId) {
  if (!worldId) return [];
  return db
    .prepare('SELECT user_id FROM world_allowed_users WHERE world_id = ? ORDER BY created_at ASC')
    .all(worldId)
    .map((r) => Number(r.user_id));
}

export function isUserAllowedInCustomWorld(worldId, userId) {
  if (!worldId || !userId) return false;
  const row = db
    .prepare('SELECT 1 FROM world_allowed_users WHERE world_id = ? AND user_id = ?')
    .get(worldId, userId);
  return Boolean(row);
}

export const MARKER_VISIBILITY_VALUES = [
  'public',
  'friends',
  'selected_friends',
  'exclude_friends',
  'private',
];

export function getMarkerVisibilityUserIds(markerId, mode) {
  if (!markerId || (mode !== 'allow' && mode !== 'exclude')) return [];
  return db
    .prepare(
      'SELECT user_id FROM marker_visibility_users WHERE marker_id = ? AND mode = ? ORDER BY created_at ASC'
    )
    .all(markerId, mode)
    .map((r) => Number(r.user_id));
}

export function setMarkerVisibilityUsers(markerId, mode, userIds, creatorId) {
  db.prepare('DELETE FROM marker_visibility_users WHERE marker_id = ?').run(markerId);
  if (mode !== 'allow' && mode !== 'exclude') return [];
  const cleanIds = [
    ...new Set(
      (Array.isArray(userIds) ? userIds : [])
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0 && id !== Number(creatorId))
    ),
  ];
  const existsStmt = db.prepare('SELECT id FROM users WHERE id = ?');
  const insertStmt = db.prepare(
    'INSERT OR IGNORE INTO marker_visibility_users (marker_id, user_id, mode) VALUES (?, ?, ?)'
  );
  const saved = [];
  for (const uid of cleanIds) {
    if (existsStmt.get(uid)) {
      insertStmt.run(markerId, uid, mode);
      saved.push(uid);
    }
  }
  return saved;
}

export function isUserInMarkerVisibilityList(markerId, userId, mode) {
  if (!markerId || !userId) return false;
  const row = db
    .prepare('SELECT 1 FROM marker_visibility_users WHERE marker_id = ? AND user_id = ? AND mode = ?')
    .get(markerId, userId, mode);
  return Boolean(row);
}

export function canViewMarker(marker, viewerId) {
  if (!marker) return false;
  if (viewerId && Number(marker.creator_id) === Number(viewerId)) {
    return true;
  }
  const vis = marker.visibility || 'public';
  if (vis === 'public') return true;
  if (vis === 'private') return false;
  if (vis === 'exclude_friends') {
    if (!viewerId) return true;
    return !isUserInMarkerVisibilityList(marker.id, viewerId, 'exclude');
  }
  if (!viewerId) return false;
  if (vis === 'friends') {
    return areFriends(marker.creator_id, viewerId);
  }
  if (vis === 'selected_friends') {
    return isUserInMarkerVisibilityList(marker.id, viewerId, 'allow');
  }
  return true;
}

export function canJoinCustomWorld(world, viewerId) {
  if (!world || world.type !== 'custom') return { allowed: false, reason: '自定义世界不存在' };
  const privacy = world.privacy || 'public';
  if (viewerId && Number(world.owner_id) === Number(viewerId)) {
    return { allowed: true };
  }
  if (privacy === 'public') {
    return { allowed: true };
  }
  if (privacy === 'private') {
    return { allowed: false, reason: '该自定义世界已设为仅自己可见' };
  }
  if (!viewerId) {
    if (privacy === 'selected_friends') {
      return { allowed: false, reason: '该自定义世界仅对创建者指定的部分好友可见，请先登录' };
    }
    if (privacy === 'mutual_friends') {
      return { allowed: false, reason: '该自定义世界仅对共同好友可见，请先登录' };
    }
    return { allowed: false, reason: '该自定义世界仅对创建者的好友可见，请先登录' };
  }
  if (privacy === 'selected_friends') {
    if (isUserAllowedInCustomWorld(world.id, viewerId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: '该自定义世界仅对创建者指定的部分好友开放' };
  }
  const friend = areFriends(world.owner_id, viewerId);
  if (privacy === 'friends') {
    if (!friend) {
      return { allowed: false, reason: '该自定义世界仅对创建者的好友开放，请先添加创建者为好友' };
    }
    return { allowed: true };
  }
  if (privacy === 'mutual_friends') {
    if (!friend) {
      return { allowed: false, reason: '该自定义世界仅对共同好友开放，请先添加创建者为好友' };
    }
    if (getMutualFriendCount(world.owner_id, viewerId) < 1) {
      return { allowed: false, reason: '该自定义世界仅对共同好友开放，你与创建者暂无共同好友' };
    }
    return { allowed: true };
  }
  return { allowed: true };
}

export function canPreviewCustomWorldWithCode(world, viewerId, shareCode) {
  if (!world || world.type !== 'custom') return { allowed: false, reason: '自定义世界不存在' };
  if (viewerId) {
    const access = canAccessWorld(world, viewerId);
    if (access.allowed) return access;
    if (shareCode && shareCode === world.code) {
      const joinCheck = canJoinCustomWorld(world, viewerId);
      if (joinCheck.allowed) return { allowed: true, canEdit: false };
      return { allowed: false, reason: joinCheck.reason };
    }
    return access;
  }
  if (shareCode && shareCode === world.code) {
    const joinCheck = canJoinCustomWorld(world, null);
    if (joinCheck.allowed) return { allowed: true, canEdit: false };
    return { allowed: false, reason: joinCheck.reason };
  }
  return { allowed: false, reason: '请先加入该自定义世界' };
}

export function canAccessWorld(world, viewerId) {
  if (!world) return { allowed: false, reason: '世界不存在' };
  if (world.type === 'custom') {
    if (viewerId && Number(world.owner_id) === Number(viewerId)) {
      return { allowed: true, canEdit: true };
    }
    const joinCheck = canJoinCustomWorld(world, viewerId);
    if (!joinCheck.allowed) {
      return { allowed: false, reason: joinCheck.reason };
    }
    const isMember = viewerId
      ? db
          .prepare('SELECT 1 FROM world_members WHERE world_id = ? AND user_id = ?')
          .get(world.id, viewerId)
      : null;
    if (isMember) return { allowed: true, canEdit: true };
    if ((world.privacy || 'public') === 'selected_friends' && isUserAllowedInCustomWorld(world.id, viewerId)) {
      return { allowed: true, canEdit: true };
    }
    return { allowed: false, reason: '请先通过世界 ID 码加入该自定义世界' };
  }
  // Main world privacy
  if (Number(world.owner_id) === Number(viewerId)) {
    return { allowed: true, canEdit: true };
  }
  // Per-friend main world blocklist takes highest priority
  if (viewerId && isBlockedFromMainWorld(world.owner_id, viewerId)) {
    return { allowed: false, reason: '对方已设置主世界访问权限，暂无法进入' };
  }
  const owner = db.prepare('SELECT main_world_privacy FROM users WHERE id = ?').get(world.owner_id);
  const privacy = owner?.main_world_privacy || 'friends';
  const friend = areFriends(world.owner_id, viewerId);
  if (privacy === 'private') {
    return { allowed: false, reason: '对方的主世界已设为仅自己可见' };
  }
  if (privacy === 'mutual_friends') {
    if (!friend) {
      return { allowed: false, reason: '对方的主世界设为仅共同好友可见，请先添加好友' };
    }
    if (getMutualFriendCount(world.owner_id, viewerId) < 1) {
      return { allowed: false, reason: '对方的主世界设为仅共同好友可见，你们暂无共同好友' };
    }
    return { allowed: true, canEdit: true };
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
