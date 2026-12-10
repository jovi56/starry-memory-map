import { Router } from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  db,
  generateNextUid,
  getBlockedMainWorldUserIds,
  getDefaultUserMarkerStyle,
  getMutualFriendCount,
  MARKER_ICON_KEYS,
} from '../db.js';
import { authMiddleware, sanitizeUser, signToken } from '../auth.js';
import { isCloudPersistenceEnabled, saveUploadToCloud } from '../cloudPersistence.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR, 'uploads')
    : path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const profileStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg').toLowerCase() || '.jpg';
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `profile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`);
  },
});

const uploadProfileImage = multer({
  storage: profileStorage,
  limits: { fileSize: 6 * 1024 * 1024, files: 1 },
});

const router = Router();

const AVATAR_GRADIENTS = [
  'linear-gradient(135deg,#38bdf8,#6366f1)',
  'linear-gradient(135deg,#f472b6,#818cf8)',
  'linear-gradient(135deg,#34d399,#0ea5e9)',
  'linear-gradient(135deg,#fbbf24,#f97316)',
  'linear-gradient(135deg,#a78bfa,#ec4899)',
  'linear-gradient(135deg,#22d3ee,#3b82f6)',
];

// Register new account -> automatically issues unique all-digit account (UID) & creates default Main World
router.post('/register', (req, res) => {
  const { password, nickname } = req.body || {};
  const cleanPass = String(password || '');

  if (cleanPass.length < 6) {
    return res.status(400).json({ error: '密码长度至少为 6 位' });
  }

  const uid = generateNextUid();
  const numericAccount = uid; // All-digit system-assigned login account
  const cleanNick = String(nickname || '').trim().slice(0, 24) || `星旅人${uid}`;
  const passwordHash = bcrypt.hashSync(cleanPass, 10);
  const avatarColor = AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)];
  const defaultMarkerStyle = getDefaultUserMarkerStyle(uid);

  const result = db
    .prepare(
      `INSERT INTO users (uid, username, nickname, password_hash, avatar_color, marker_icon, marker_color, bio, main_world_privacy)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'friends')`
    )
    .run(
      uid,
      numericAccount,
      cleanNick,
      passwordHash,
      avatarColor,
      defaultMarkerStyle.markerIcon,
      defaultMarkerStyle.markerColor,
      '在星空地图上点亮属于自己的每一座城 ✨'
    );

  const userId = Number(result.lastInsertRowid);

  // Create default Main World
  const mainWorldRes = db
    .prepare(
      `INSERT INTO worlds (code, type, name, description, owner_id, cover_theme)
       VALUES (?, 'main', ?, ?, ?, 'nebula-blue')`
    )
    .run(`MAIN_${uid}`, `${cleanNick}的主世界`, '我的个人星空记忆领地', userId);

  db.prepare(`INSERT INTO world_members (world_id, user_id, role) VALUES (?, ?, 'owner')`).run(
    Number(mainWorldRes.lastInsertRowid),
    userId
  );

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const token = signToken(user);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

// Login by username OR uid
router.post('/login', (req, res) => {
  const { account, password } = req.body || {};
  const cleanAccount = String(account || '').trim();
  const cleanPass = String(password || '');

  if (!cleanAccount || !cleanPass) {
    return res.status(400).json({ error: '请输入账号/UID 和密码' });
  }

  const user = db
    .prepare('SELECT * FROM users WHERE username = ? OR uid = ?')
    .get(cleanAccount, cleanAccount);

  if (!user || !bcrypt.compareSync(cleanPass, user.password_hash)) {
    return res.status(401).json({ error: '账号/UID 或密码错误' });
  }

  const token = signToken(user);
  res.json({ token, user: sanitizeUser(user) });
});

// 1-second passwordless quick join for Moments / H5 visitors (issues real UID & Main World)
router.post('/quick-join', (req, res) => {
  const { nickname, avatarColor } = req.body || {};
  const cleanNick = String(nickname || '').trim().slice(0, 20);
  if (!cleanNick) {
    return res.status(400).json({ error: '请输入一个好听的星空昵称' });
  }

  const uid = generateNextUid();
  const username = uid;
  const randomPass = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const passwordHash = bcrypt.hashSync(randomPass, 8);
  const resolvedColor =
    avatarColor && String(avatarColor).startsWith('linear-gradient')
      ? String(avatarColor).slice(0, 80)
      : AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)];
  const defaultMarkerStyle = getDefaultUserMarkerStyle(uid);

  const result = db
    .prepare(
      `INSERT INTO users (uid, username, nickname, password_hash, avatar_color, marker_icon, marker_color, bio, main_world_privacy, is_guest_quick)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'public', 1)`
    )
    .run(
      uid,
      username,
      cleanNick,
      passwordHash,
      resolvedColor,
      defaultMarkerStyle.markerIcon,
      defaultMarkerStyle.markerColor,
      '循着朋友的星光而来，一起点亮世界星图 ✨'
    );

  const userId = Number(result.lastInsertRowid);

  const mainWorldRes = db
    .prepare(
      `INSERT INTO worlds (code, type, name, description, owner_id, cover_theme, template)
       VALUES (?, 'main', ?, ?, ?, 'nebula-blue', 'default')`
    )
    .run(`MAIN_${uid}`, `${cleanNick}的主世界`, '我的个人星空记忆领地', userId);

  db.prepare(`INSERT INTO world_members (world_id, user_id, role) VALUES (?, ?, 'owner')`).run(
    Number(mainWorldRes.lastInsertRowid),
    userId
  );

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const token = signToken(user);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

// Upgrade quick-joined guest account by setting a password for their system-assigned numeric account
router.post('/upgrade', authMiddleware, (req, res) => {
  const { password } = req.body || {};
  const cleanPass = String(password || '');

  if (cleanPass.length < 6) {
    return res.status(400).json({ error: '密码长度至少为 6 位' });
  }

  const numericAccount = req.user.uid;
  const passwordHash = bcrypt.hashSync(cleanPass, 10);
  db.prepare(
    `UPDATE users SET username = ?, password_hash = ?, is_guest_quick = 0 WHERE id = ?`
  ).run(numericAccount, passwordHash, req.user.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: sanitizeUser(updated) });
});

// Get current user + stats
router.get('/me', authMiddleware, (req, res) => {
  const userId = req.user.id;
  const mainWorld = db
    .prepare(`SELECT * FROM worlds WHERE owner_id = ? AND type = 'main'`)
    .get(userId);

  const stats = db
    .prepare(
      `SELECT
        COUNT(DISTINCT CASE WHEN status = 'visited' THEN city END) AS litCities,
        COUNT(CASE WHEN status = 'visited' THEN 1 END) AS visitedCount,
        COUNT(CASE WHEN status = 'wishlist' THEN 1 END) AS wishlistCount
       FROM markers WHERE creator_id = ?`
    )
    .get(userId);

  const worldCount = db
    .prepare(`SELECT COUNT(*) AS c FROM world_members wm JOIN worlds w ON w.id = wm.world_id WHERE wm.user_id = ? AND w.type = 'custom'`)
    .get(userId).c;

  const friendCount = db
    .prepare(`SELECT COUNT(*) AS c FROM friendships WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)`)
    .get(userId, userId).c;

  res.json({
    user: sanitizeUser(req.user),
    mainWorldId: mainWorld?.id || null,
    stats: {
      litCities: Number(stats?.litCities || 0),
      visitedCount: Number(stats?.visitedCount || 0),
      wishlistCount: Number(stats?.wishlistCount || 0),
      customWorldCount: Number(worldCount || 0),
      friendCount: Number(friendCount || 0),
    },
  });
});

// Update profile & Main World privacy & personal star marker badge
router.patch('/profile', authMiddleware, (req, res) => {
  const { nickname, bio, mainWorldPrivacy, avatarColor, avatarUrl, coverUrl, markerIcon, markerColor } =
    req.body || {};
  const allowedPrivacy = ['public', 'friends', 'mutual_friends', 'private'];

  const nextNick = nickname !== undefined ? String(nickname).trim().slice(0, 24) : req.user.nickname;
  const nextBio = bio !== undefined ? String(bio).trim().slice(0, 120) : req.user.bio;
  const nextPrivacy = allowedPrivacy.includes(mainWorldPrivacy)
    ? mainWorldPrivacy
    : req.user.main_world_privacy;
  const nextColor = avatarColor ? String(avatarColor).slice(0, 100) : req.user.avatar_color;
  const nextMarkerIcon =
    markerIcon !== undefined && MARKER_ICON_KEYS.includes(String(markerIcon))
      ? String(markerIcon)
      : req.user.marker_icon || '';
  const nextMarkerColor =
    markerColor !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(markerColor))
      ? String(markerColor)
      : req.user.marker_color || '';

  let nextAvatarUrl = req.user.avatar_url || '';
  if (avatarUrl !== undefined) {
    const clean = String(avatarUrl || '').trim().slice(0, 260);
    if (clean === '' || clean.startsWith('/uploads/')) {
      nextAvatarUrl = clean;
    }
  }

  let nextCoverUrl = req.user.cover_url || '';
  if (coverUrl !== undefined) {
    const clean = String(coverUrl || '').trim().slice(0, 260);
    if (clean === '' || clean.startsWith('/uploads/') || clean.startsWith('linear-gradient') || clean.startsWith('radial-gradient')) {
      nextCoverUrl = clean;
    }
  }

  db.prepare(
    `UPDATE users SET nickname = ?, bio = ?, main_world_privacy = ?, avatar_color = ?, avatar_url = ?, cover_url = ?, marker_icon = ?, marker_color = ? WHERE id = ?`
  ).run(
    nextNick || req.user.nickname,
    nextBio,
    nextPrivacy,
    nextColor,
    nextAvatarUrl,
    nextCoverUrl,
    nextMarkerIcon,
    nextMarkerColor,
    req.user.id
  );

  // Sync main world name if nickname changed
  if (nextNick && nextNick !== req.user.nickname) {
    db.prepare(`UPDATE worlds SET name = ? WHERE owner_id = ? AND type = 'main'`).run(
      `${nextNick}的主世界`,
      req.user.id
    );
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: sanitizeUser(updated) });
});

// Upload custom avatar image (persisted to cloud DB when configured)
router.post('/avatar', authMiddleware, uploadProfileImage.single('image'), async (req, res) => {
  const file = req.file;
  if (!file) {
    return res.status(400).json({ error: '请选择要上传的头像图片' });
  }
  try {
    if (isCloudPersistenceEnabled()) {
      const buf = await fs.promises.readFile(file.path);
      await saveUploadToCloud(file.filename, file.mimetype || 'image/jpeg', buf);
    }
    const avatarUrl = `/uploads/${file.filename}`;
    db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, req.user.id);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({ avatarUrl, user: sanitizeUser(updated) });
  } catch (err) {
    console.error('[Avatar Upload] Failed:', err.message);
    res.status(500).json({ error: '头像上传失败，请稍后重试' });
  }
});

// Upload custom profile cover image (persisted to cloud DB when configured)
router.post('/cover', authMiddleware, uploadProfileImage.single('image'), async (req, res) => {
  const file = req.file;
  if (!file) {
    return res.status(400).json({ error: '请选择要上传的封面图片' });
  }
  try {
    if (isCloudPersistenceEnabled()) {
      const buf = await fs.promises.readFile(file.path);
      await saveUploadToCloud(file.filename, file.mimetype || 'image/jpeg', buf);
    }
    const coverUrl = `/uploads/${file.filename}`;
    db.prepare('UPDATE users SET cover_url = ? WHERE id = ?').run(coverUrl, req.user.id);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({ coverUrl, user: sanitizeUser(updated) });
  } catch (err) {
    console.error('[Cover Upload] Failed:', err.message);
    res.status(500).json({ error: '封面上传失败，请稍后重试' });
  }
});

// Change account password (supports normal password change and first-time password setup for quick-joined users)
router.post('/password', authMiddleware, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const cleanCurrent = String(currentPassword || '');
  const cleanNew = String(newPassword || '');

  if (cleanNew.length < 6 || cleanNew.length > 64) {
    return res.status(400).json({ error: '新密码长度需在 6～64 位之间' });
  }

  const isGuestQuick = Boolean(req.user.is_guest_quick);
  if (!isGuestQuick) {
    if (!cleanCurrent) {
      return res.status(400).json({ error: '请输入当前原密码' });
    }
    if (!bcrypt.compareSync(cleanCurrent, req.user.password_hash)) {
      return res.status(400).json({ error: '当前原密码不正确' });
    }
    if (cleanCurrent === cleanNew) {
      return res.status(400).json({ error: '新密码不能与当前密码相同' });
    }
  }

  const passwordHash = bcrypt.hashSync(cleanNew, 10);
  db.prepare(
    `UPDATE users SET password_hash = ?, is_guest_quick = 0 WHERE id = ?`
  ).run(passwordHash, req.user.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ ok: true, user: sanitizeUser(updated) });
});

// Get list of friends + who is blocked from entering my main world
router.get('/privacy-blocks', authMiddleware, (req, res) => {
  const userId = req.user.id;
  const blockedSet = new Set(getBlockedMainWorldUserIds(userId));
  const friendRows = db
    .prepare(
      `SELECT u.*
       FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
       WHERE f.status = 'accepted' AND (f.requester_id = ? OR f.addressee_id = ?)
       ORDER BY u.nickname ASC`
    )
    .all(userId, userId, userId);

  res.json({
    blockedUserIds: [...blockedSet],
    friends: friendRows.map((u) => ({
      ...sanitizeUser(u),
      mutualFriendCount: getMutualFriendCount(userId, u.id),
      blockedFromMyMainWorld: blockedSet.has(Number(u.id)),
    })),
  });
});

// Batch replace list of users blocked from entering my main world
router.put('/privacy-blocks', authMiddleware, (req, res) => {
  const userId = Number(req.user.id);
  const rawIds = Array.isArray(req.body?.blockedUserIds) ? req.body.blockedUserIds : [];
  const nextIds = [...new Set(rawIds.map(Number).filter((id) => Number.isInteger(id) && id > 0 && id !== userId))];

  db.prepare('DELETE FROM main_world_blocks WHERE owner_id = ?').run(userId);
  const insertStmt = db.prepare(
    'INSERT OR IGNORE INTO main_world_blocks (owner_id, blocked_user_id) VALUES (?, ?)'
  );
  const userExists = db.prepare('SELECT id FROM users WHERE id = ?');
  for (const targetId of nextIds) {
    if (userExists.get(targetId)) {
      insertStmt.run(userId, targetId);
    }
  }

  res.json({ ok: true, blockedUserIds: getBlockedMainWorldUserIds(userId) });
});

export default router;
