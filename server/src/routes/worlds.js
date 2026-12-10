import { Router } from 'express';
import {
  canAccessWorld,
  canJoinCustomWorld,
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
const ALLOWED_CUSTOM_PRIVACIES = new Set([
  'public',
  'friends',
  'mutual_friends',
  'selected_friends',
  'private',
]);

function syncCustomWorldAllowedUsers(world, owner, rawUserIds, notifyNew = false) {
  const ownerId = Number(owner.id);
  const existingAllowed = new Set(
    db
      .prepare('SELECT user_id FROM world_allowed_users WHERE world_id = ?')
      .all(world.id)
      .map((r) => Number(r.user_id))
  );
  const cleanIds = [
    ...new Set(
      (Array.isArray(rawUserIds) ? rawUserIds : [])
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0 && id !== ownerId)
    ),
  ];

  db.prepare('DELETE FROM world_allowed_users WHERE world_id = ?').run(world.id);
  const userExists = db.prepare('SELECT id FROM users WHERE id = ?');
  const insertAllowed = db.prepare(
    'INSERT OR IGNORE INTO world_allowed_users (world_id, user_id) VALUES (?, ?)'
  );
  const insertMember = db.prepare(
    `INSERT OR IGNORE INTO world_members (world_id, user_id, role) VALUES (?, ?, 'member')`
  );

  const newlyInvited = [];
  for (const uid of cleanIds) {
    if (!userExists.get(uid)) continue;
    insertAllowed.run(world.id, uid);
    insertMember.run(world.id, uid);
    if (!existingAllowed.has(uid)) {
      newlyInvited.push(uid);
    }
  }

  if (notifyNew && newlyInvited.length > 0) {
    for (const uid of newlyInvited) {
      createNotification({
        userId: uid,
        actorId: ownerId,
        worldId: world.id,
        type: 'world_joined',
        title: `${owner.nickname} 邀请你加入专属自定义世界「${world.name}」`,
        body: '点击顶部「自定义世界」下拉列表即可进入共建 ✨',
      });
    }
    pushToUsers(newlyInvited, {
      type: 'notification',
      worldId: world.id,
      title: `${owner.nickname} 邀请你加入自定义世界「${world.name}」`,
    });
  }
}

// Get user's own Main World + joined Custom Worlds (filters out worlds where access was revoked)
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
    .all(userId)
    .filter((w) => canAccessWorld(w, userId).allowed);

  res.json({
    mainWorld: mainWorld ? enrichWorld(mainWorld, userId) : null,
    customWorlds: customWorlds.map((w) => enrichWorld(w, userId)),
  });
});

// Create a new Custom World (with privacy setting + optional selected friends)
router.post('/custom', (req, res) => {
  const { name, description, coverTheme, template, privacy, allowedUserIds } = req.body || {};
  const cleanName = String(name || '').trim();
  if (cleanName.length < 1 || cleanName.length > 30) {
    return res.status(400).json({ error: '世界名称需在 1-30 个字符之间' });
  }
  const cleanTemplate = ALLOWED_TEMPLATES.has(String(template || '')) ? String(template) : 'default';
  const cleanPrivacy = ALLOWED_CUSTOM_PRIVACIES.has(String(privacy || ''))
    ? String(privacy)
    : 'public';
  const code = generateWorldCode();
  const result = db
    .prepare(
      `INSERT INTO worlds (code, type, name, description, owner_id, cover_theme, template, privacy)
       VALUES (?, 'custom', ?, ?, ?, ?, ?, ?)`
    )
    .run(
      code,
      cleanName,
      String(description || '').trim().slice(0, 140),
      req.user.id,
      String(coverTheme || 'nebula-blue'),
      cleanTemplate,
      cleanPrivacy
    );

  const worldId = Number(result.lastInsertRowid);
  db.prepare(`INSERT INTO world_members (world_id, user_id, role) VALUES (?, ?, 'owner')`).run(
    worldId,
    req.user.id
  );

  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  if (cleanPrivacy === 'selected_friends') {
    syncCustomWorldAllowedUsers(world, req.user, allowedUserIds, true);
  }

  res.status(201).json({ world: enrichWorld(world, req.user.id) });
});

// Update a Custom World's privacy & allowed friends (owner only)
router.patch('/:id/privacy', (req, res) => {
  const worldId = Number(req.params.id);
  const world = db.prepare(`SELECT * FROM worlds WHERE id = ? AND type = 'custom'`).get(worldId);
  if (!world) return res.status(404).json({ error: '自定义世界不存在' });
  if (Number(world.owner_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: '只有该自定义世界的创建者才能修改权限' });
  }

  const nextPrivacy = ALLOWED_CUSTOM_PRIVACIES.has(String(req.body?.privacy || ''))
    ? String(req.body.privacy)
    : world.privacy || 'public';

  db.prepare('UPDATE worlds SET privacy = ? WHERE id = ?').run(nextPrivacy, worldId);
  const updatedWorld = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);

  if (nextPrivacy === 'selected_friends') {
    syncCustomWorldAllowedUsers(updatedWorld, req.user, req.body?.allowedUserIds, true);
  } else if (Array.isArray(req.body?.allowedUserIds)) {
    syncCustomWorldAllowedUsers(updatedWorld, req.user, req.body.allowedUserIds, false);
  }

  res.json({ world: enrichWorld(updatedWorld, req.user.id) });
});

// Join a Custom World by its ID code (enforces custom world privacy!)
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

  const joinCheck = canJoinCustomWorld(world, req.user.id);
  if (!joinCheck.allowed) {
    return res.status(403).json({ error: joinCheck.reason || '无权加入该自定义世界' });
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

// Search custom worlds by code or name (hides other users' private worlds)
router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ worlds: [] });

  const rows = db
    .prepare(
      `SELECT * FROM worlds
       WHERE type = 'custom' AND (code = ? OR name LIKE ?)
       ORDER BY created_at DESC LIMIT 20`
    )
    .all(q, `%${q}%`)
    .filter((w) => {
      const p = w.privacy || 'public';
      if (p === 'private' && Number(w.owner_id) !== Number(req.user.id)) return false;
      if (p === 'selected_friends' && !canJoinCustomWorld(w, req.user.id).allowed) {
        // Hide unlisted selected-friends worlds from name search; only show if exact code entered
        return w.code === q;
      }
      return true;
    })
    .slice(0, 15);

  const result = rows.map((w) => {
    const joined = Boolean(
      db.prepare('SELECT 1 FROM world_members WHERE world_id = ? AND user_id = ?').get(w.id, req.user.id)
    );
    return {
      ...enrichWorld(w, req.user.id),
      joined: joined && canAccessWorld(w, req.user.id).allowed,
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
