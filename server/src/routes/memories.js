import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  areFriends,
  canAccessWorld,
  canPreviewCustomWorldWithCode,
  canViewMarker,
  createNotification,
  db,
} from '../db.js';
import { authMiddleware, optionalAuthMiddleware } from '../auth.js';
import { pushToUsers } from '../ws.js';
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

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase() || '.png';
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext) ? ext : '.png';
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 9 },
});

const router = Router();

function canViewMemory(mem, viewerId) {
  if (!viewerId) return mem.visibility === 'public';
  if (Number(mem.author_id) === Number(viewerId)) return true;
  if (mem.visibility === 'private') return false;
  if (mem.visibility === 'friends') return areFriends(mem.author_id, viewerId);
  return true;
}

// Upload up to 9 images for a memory post (persists to cloud PostgreSQL when DATABASE_URL is configured)
router.post('/upload', authMiddleware, upload.array('images', 9), async (req, res) => {
  const files = Array.isArray(req.files) ? req.files : [];
  try {
    if (isCloudPersistenceEnabled() && files.length > 0) {
      await Promise.all(
        files.map(async (f) => {
          const buf = await fs.promises.readFile(f.path);
          await saveUploadToCloud(f.filename, f.mimetype || 'image/jpeg', buf);
        })
      );
    }
    const urls = files.map((f) => `/uploads/${f.filename}`);
    res.json({ urls });
  } catch (err) {
    console.error('[Upload] Failed to persist images to cloud DB:', err.message);
    res.status(500).json({ error: '照片写入云端失败，请稍后重试' });
  }
});

// List memories & nested tree comments for a marker (supports zero-login guest preview on shared worlds!)
router.get('/marker/:markerId', optionalAuthMiddleware, (req, res) => {
  const markerId = Number(req.params.markerId);
  const shareCode = String(req.query.shareCode || '').trim();
  const marker = db.prepare('SELECT * FROM markers WHERE id = ?').get(markerId);
  if (!marker) return res.status(404).json({ error: '标记不存在' });

  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(marker.world_id);
  const viewerId = req.user ? req.user.id : null;

  let allowed = false;
  let denyReason = '无权查看此地点回忆';
  if (world?.type === 'custom') {
    const access = canPreviewCustomWorldWithCode(world, viewerId, shareCode);
    allowed = access.allowed;
    denyReason = access.reason || denyReason;
  } else if (viewerId) {
    const access = canAccessWorld(world, viewerId);
    allowed = access.allowed;
    denyReason = access.reason || denyReason;
  } else if (world?.type === 'main') {
    const owner = db.prepare('SELECT main_world_privacy FROM users WHERE id = ?').get(world.owner_id);
    if ((owner?.main_world_privacy || 'friends') === 'public') {
      allowed = true;
    } else {
      denyReason = '该主世界需登录或加好友后查看回忆';
    }
  }

  if (!allowed) return res.status(403).json({ error: denyReason });
  if (!canViewMarker(marker, viewerId)) {
    return res.status(403).json({ error: '该标记已设置隐私权限，暂不可查看' });
  }

  const rows = db
    .prepare(
      `SELECT m.*,
              u.uid AS author_uid,
              u.nickname AS author_nickname,
              u.avatar_color AS author_avatar_color,
              ru.nickname AS reply_to_nickname,
              (SELECT COUNT(*) FROM memory_likes ml WHERE ml.memory_id = m.id) AS like_count,
              (SELECT COUNT(*) FROM memory_likes ml WHERE ml.memory_id = m.id AND ml.user_id = ?) AS liked_by_me
       FROM memories m
       JOIN users u ON u.id = m.author_id
       LEFT JOIN users ru ON ru.id = m.reply_to_user_id
       WHERE m.marker_id = ?
       ORDER BY m.created_at ASC`
    )
    .all(viewerId ?? -1, markerId);

  const visible = rows.filter((r) => canViewMemory(r, viewerId));

  const formatRow = (r) => ({
    id: r.id,
    markerId: r.marker_id,
    worldId: r.world_id,
    parentId: r.parent_id,
    author: {
      id: r.author_id,
      uid: r.author_uid,
      nickname: r.author_nickname,
      avatarColor: r.author_avatar_color,
    },
    replyToUserId: r.reply_to_user_id,
    replyToNickname: r.reply_to_nickname || null,
    content: r.content,
    images: JSON.parse(r.images_json || '[]'),
    tags: JSON.parse(r.tags_json || '[]'),
    visitDate: r.visit_date || '',
    visibility: r.visibility,
    likeCount: Number(r.like_count || 0),
    likedByMe: Boolean(r.liked_by_me),
    createdAt: r.created_at,
    replies: [],
  });

  const roots = [];
  const rootMap = new Map();
  const pendingReplies = [];

  for (const r of visible) {
    const item = formatRow(r);
    if (!r.parent_id) {
      roots.push(item);
      rootMap.set(item.id, item);
    } else {
      pendingReplies.push(item);
    }
  }

  // Attach nested replies under their root memory (social-app style 2-level tree with @replyTo)
  for (const rep of pendingReplies) {
    const parent = rootMap.get(rep.parentId);
    if (parent) {
      parent.replies.push(rep);
    }
  }

  // Latest top-level memories first
  roots.reverse();
  res.json({ memories: roots });
});

// Create a top-level memory OR a nested reply on a marker
router.post('/marker/:markerId', authMiddleware, (req, res) => {
  const markerId = Number(req.params.markerId);
  const marker = db.prepare('SELECT * FROM markers WHERE id = ?').get(markerId);
  if (!marker) return res.status(404).json({ error: '标记不存在' });

  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(marker.world_id);
  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed) return res.status(403).json({ error: access.reason });
  if (!canViewMarker(marker, req.user.id)) {
    return res.status(403).json({ error: '你暂无权限在该标记下发表回忆' });
  }

  const { content, images, tags, visitDate, visibility, parentId, replyToUserId } = req.body || {};
  const cleanContent = String(content || '').trim();
  if (!cleanContent) {
    return res.status(400).json({ error: '评论内容不能为空' });
  }

  const allowedVis = ['public', 'friends', 'private'];
  const cleanVis = allowedVis.includes(visibility) ? visibility : 'public';
  const cleanImages = Array.isArray(images) ? images.slice(0, 9).map(String) : [];
  const cleanTags = Array.isArray(tags) ? tags.slice(0, 5).map((t) => String(t).trim()).filter(Boolean) : [];

  let resolvedParentId = null;
  let targetNotifyUserId = marker.creator_id;

  if (parentId) {
    const parentRow = db.prepare('SELECT * FROM memories WHERE id = ? AND marker_id = ?').get(Number(parentId), markerId);
    if (!parentRow) return res.status(404).json({ error: '回复的原评论不存在' });
    // Flatten deeper replies into root parent while preserving reply_to_user_id
    resolvedParentId = parentRow.parent_id ? parentRow.parent_id : parentRow.id;
    targetNotifyUserId = replyToUserId ? Number(replyToUserId) : parentRow.author_id;
  }

  const result = db
    .prepare(
      `INSERT INTO memories (marker_id, world_id, author_id, parent_id, reply_to_user_id, content, images_json, tags_json, visit_date, visibility)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      markerId,
      marker.world_id,
      req.user.id,
      resolvedParentId,
      replyToUserId ? Number(replyToUserId) : null,
      cleanContent.slice(0, 1000),
      JSON.stringify(cleanImages),
      JSON.stringify(cleanTags),
      String(visitDate || ''),
      cleanVis
    );

  // Send notification (skip if private)
  if (cleanVis !== 'private' && targetNotifyUserId && Number(targetNotifyUserId) !== Number(req.user.id)) {
    const title = resolvedParentId
      ? `${req.user.nickname} 回复了你在「${marker.place_name}」的评论`
      : `${req.user.nickname} 在「${marker.place_name}」留下了新回忆`;
    createNotification({
      userId: targetNotifyUserId,
      actorId: req.user.id,
      worldId: marker.world_id,
      markerId,
      type: resolvedParentId ? 'comment_reply' : 'memory_posted',
      title,
      body: cleanContent.slice(0, 80),
    });
    pushToUsers([targetNotifyUserId], { type: 'notification', worldId: marker.world_id, markerId, title });
  }

  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

// Toggle like on a memory
router.post('/:memoryId/like', authMiddleware, (req, res) => {
  const memoryId = Number(req.params.memoryId);
  const existing = db
    .prepare('SELECT 1 FROM memory_likes WHERE memory_id = ? AND user_id = ?')
    .get(memoryId, req.user.id);

  if (existing) {
    db.prepare('DELETE FROM memory_likes WHERE memory_id = ? AND user_id = ?').run(memoryId, req.user.id);
    return res.json({ liked: false });
  }
  db.prepare('INSERT INTO memory_likes (memory_id, user_id) VALUES (?, ?)').run(memoryId, req.user.id);
  res.json({ liked: true });
});

// Delete own memory
router.delete('/:memoryId', authMiddleware, (req, res) => {
  const memoryId = Number(req.params.memoryId);
  const row = db.prepare('SELECT * FROM memories WHERE id = ?').get(memoryId);
  if (!row) return res.status(404).json({ error: '回忆不存在' });
  if (Number(row.author_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: '只能删除自己发布的回忆或评论' });
  }
  db.prepare('DELETE FROM memories WHERE id = ?').run(memoryId);
  res.json({ ok: true });
});

export default router;
