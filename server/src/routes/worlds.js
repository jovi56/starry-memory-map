import { Router } from 'express';
import {
  canAccessWorld,
  createNotification,
  db,
  generateWorldCode,
} from '../db.js';
import { authMiddleware, sanitizeUser } from '../auth.js';
import { pushToUsers } from '../ws.js';
import { enrichWorld } from '../services/worldSerializer.js';

const router = Router();
router.use(authMiddleware);

const ALLOWED_TEMPLATES = new Set(['default', 'graduation', 'treasure', 'couple', 'wishlist_pool']);

// Get user's own Main World + joined Custom Worlds
router.get('/mine', (req, res) => {
  const userId = req.user.id;
  const mainWorld = db
    .prepare(`SELECT * FROM worlds WHERE owner_id = ? AND type = 'main'`)
    .get(userId);

  const customWorlds = db
    .prepare(
      `SELECT w.* FROM worlds w
       JOIN world_members wm ON wm.world_id = w.id
       WHERE wm.user_id = ? AND w.type = 'custom'
       ORDER BY wm.joined_at DESC`
    )
    .all(userId);

  res.json({
    mainWorld: mainWorld ? enrichWorld(mainWorld, userId) : null,
    customWorlds: customWorlds.map((w) => enrichWorld(w, userId)),
  });
});

// Create a new Custom World (generates 6-digit shareable code + supports viral templates)
router.post('/custom', (req, res) => {
  const { name, description, coverTheme, template } = req.body || {};
  const cleanName = String(name || '').trim();
  if (cleanName.length < 1 || cleanName.length > 30) {
    return res.status(400).json({ error: '世界名称需在 1-30 个字符之间' });
  }
  const cleanTemplate = ALLOWED_TEMPLATES.has(String(template || '')) ? String(template) : 'default';
  const code = generateWorldCode();
  const result = db
    .prepare(
      `INSERT INTO worlds (code, type, name, description, owner_id, cover_theme, template)
       VALUES (?, 'custom', ?, ?, ?, ?, ?)`
    )
    .run(
      code,
      cleanName,
      String(description || '').trim().slice(0, 140),
      req.user.id,
      String(coverTheme || 'nebula-blue'),
      cleanTemplate
    );

  const worldId = Number(result.lastInsertRowid);
  db.prepare(`INSERT INTO world_members (world_id, user_id, role) VALUES (?, ?, 'owner')`).run(
    worldId,
    req.user.id
  );

  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  res.status(201).json({ world: enrichWorld(world, req.user.id) });
});

// Join a Custom World by its ID code (open join per user requirement)
router.post('/join', (req, res) => {
  const code = String(req.body?.code || '').trim();
  if (!code) {
    return res.status(400).json({ error: '请输入自定义世界 ID 码' });
  }
  const world = db
    .prepare(`SELECT * FROM worlds WHERE code = ? AND type = 'custom'`)
    .get(code);
  if (!world) {
    return res.status(404).json({ error: '未找到该 ID 码对应的自定义世界' });
  }

  const existing = db
    .prepare('SELECT 1 FROM world_members WHERE world_id = ? AND user_id = ?')
    .get(world.id, req.user.id);

  if (!existing) {
    db.prepare(`INSERT INTO world_members (world_id, user_id, role) VALUES (?, ?, 'member')`).run(
      world.id,
      req.user.id
    );
    const otherMembers = db
      .prepare('SELECT user_id FROM world_members WHERE world_id = ? AND user_id != ?')
      .all(world.id, req.user.id)
      .map((r) => r.user_id);

    for (const uid of otherMembers) {
      createNotification({
        userId: uid,
        actorId: req.user.id,
        worldId: world.id,
        type: 'world_joined',
        title: `${req.user.nickname} 加入了「${world.name}」`,
        body: '快去星空地图上一起点亮新记忆吧！',
      });
    }
    pushToUsers(otherMembers, {
      type: 'notification',
      worldId: world.id,
      title: `${req.user.nickname} 加入了「${world.name}」`,
    });
  }

  res.json({ world: enrichWorld(world, req.user.id), alreadyMember: Boolean(existing) });
});

// Search custom worlds by code or name
router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ worlds: [] });

  const rows = db
    .prepare(
      `SELECT * FROM worlds
       WHERE type = 'custom' AND (code = ? OR name LIKE ?)
       ORDER BY created_at DESC LIMIT 15`
    )
    .all(q, `%${q}%`);

  const result = rows.map((w) => {
    const joined = Boolean(
      db.prepare('SELECT 1 FROM world_members WHERE world_id = ? AND user_id = ?').get(w.id, req.user.id)
    );
    return {
      ...enrichWorld(w, req.user.id),
      joined,
    };
  });

  res.json({ worlds: result });
});

// Visit a user's Main World by UID (checks privacy!)
router.get('/user/:uid/main', (req, res) => {
  const targetUser = db.prepare('SELECT * FROM users WHERE uid = ?').get(String(req.params.uid));
  if (!targetUser) {
    return res.status(404).json({ error: '未找到该 UID 对应的用户' });
  }
  const world = db
    .prepare(`SELECT * FROM worlds WHERE owner_id = ? AND type = 'main'`)
    .get(targetUser.id);
  if (!world) {
    return res.status(404).json({ error: '对方尚未初始化主世界' });
  }

  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed) {
    return res.status(403).json({
      error: access.reason,
      owner: sanitizeUser(targetUser),
      privacy: targetUser.main_world_privacy,
    });
  }

  res.json({ world: enrichWorld(world, req.user.id) });
});

// Get single world details
router.get('/:id', (req, res) => {
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(Number(req.params.id));
  if (!world) return res.status(404).json({ error: '世界不存在' });
  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed) {
    return res.status(403).json({ error: access.reason });
  }
  res.json({ world: enrichWorld(world, req.user.id) });
});

export default router;
