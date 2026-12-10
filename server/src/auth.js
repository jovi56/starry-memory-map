import jwt from 'jsonwebtoken';
import { db, resolveUserMarkerStyle } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'starry-memory-map-dev-secret-2026';

export function signToken(user) {
  return jwt.sign({ id: user.id, uid: user.uid }, JWT_SECRET, { expiresIn: '30d' });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

export function sanitizeUser(row) {
  if (!row) return null;
  const { markerIcon, markerColor } = resolveUserMarkerStyle(row);
  return {
    id: row.id,
    uid: row.uid,
    username: row.username,
    nickname: row.nickname,
    avatarColor: row.avatar_color,
    avatarUrl: row.avatar_url || '',
    coverUrl: row.cover_url || '',
    markerIcon,
    markerColor,
    bio: row.bio || '',
    mainWorldPrivacy: row.main_world_privacy || 'friends',
    isGuestQuick: Boolean(row.is_guest_quick),
    createdAt: row.created_at,
  };
}

export function optionalAuthMiddleware(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
      if (user) {
        req.user = user;
      }
    }
  }
  next();
}

export function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: '请先登录' });
  }
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: '登录已过期，请重新登录' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
  if (!user) {
    return res.status(401).json({ error: '用户不存在' });
  }
  req.user = user;
  next();
}
