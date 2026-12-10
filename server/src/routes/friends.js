import { Router } from 'express';
import {
  areFriends,
  canAccessWorld,
  createNotification,
  db,
  getBlockedMainWorldUserIds,
  getMutualFriendCount,
  getMutualFriends,
  isBlockedFromMainWorld,
} from '../db.js';
import { authMiddleware, sanitizeUser } from '../auth.js';
import { pushToUsers } from '../ws.js';

const router = Router();
router.use(authMiddleware);

// Search users by UID or nickname/username
router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ users: [] });

  const rows = db
    .prepare(
      `SELECT * FROM users
       WHERE id != ? AND (uid = ? OR username LIKE ? OR nickname LIKE ?)
       LIMIT 20`
    )
    .all(req.user.id, q, `%${q}%`, `%${q}%`);

  const users = rows.map((u) => {
    const relation = db
      .prepare(
        `SELECT * FROM friendships
         WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`
      )
      .get(req.user.id, u.id, u.id, req.user.id);

    let friendStatus = 'none';
    if (relation) {
      if (relation.status === 'accepted') friendStatus = 'accepted';
      else if (relation.status === 'pending') {
        friendStatus = Number(relation.requester_id) === Number(req.user.id) ? 'outgoing' : 'incoming';
      }
    }

    return {
      ...sanitizeUser(u),
      friendStatus,
    };
  });

  res.json({ users });
});

// List accepted friends + pending incoming requests
router.get('/', (req, res) => {
  const userId = req.user.id;
  const blockedSet = new Set(getBlockedMainWorldUserIds(userId));
  const friendRows = db
    .prepare(
      `SELECT u.*,
              w.id AS main_world_id,
              (SELECT COUNT(DISTINCT city) FROM markers m WHERE m.world_id = w.id AND m.status = 'visited') AS lit_cities,
              (SELECT COUNT(*) FROM markers m WHERE m.world_id = w.id AND m.status = 'visited') AS visited_count,
              (SELECT COUNT(*) FROM markers m WHERE m.world_id = w.id AND m.status = 'wishlist') AS wishlist_count
       FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
       LEFT JOIN worlds w ON w.owner_id = u.id AND w.type = 'main'
       WHERE f.status = 'accepted' AND (f.requester_id = ? OR f.addressee_id = ?)
       ORDER BY u.nickname ASC`
    )
    .all(userId, userId, userId);

  const incomingRows = db
    .prepare(
      `SELECT f.id AS request_id, f.created_at AS requested_at, u.*
       FROM friendships f
       JOIN users u ON u.id = f.requester_id
       WHERE f.addressee_id = ? AND f.status = 'pending'
       ORDER BY f.created_at DESC`
    )
    .all(userId);

  res.json({
    friends: friendRows.map((r) => {
      const worldStub = r.main_world_id ? { id: r.main_world_id, type: 'main', owner_id: r.id } : null;
      const access = worldStub ? canAccessWorld(worldStub, userId) : { allowed: false, reason: '对方尚未初始化主世界' };
      return {
        ...sanitizeUser(r),
        mainWorldId: r.main_world_id,
        litCities: Number(r.lit_cities || 0),
        visitedCount: Number(r.visited_count || 0),
        wishlistCount: Number(r.wishlist_count || 0),
        mutualFriendCount: getMutualFriendCount(userId, r.id),
        blockedFromMyMainWorld: blockedSet.has(Number(r.id)),
        canVisitTheirMainWorld: Boolean(access.allowed),
        visitDenyReason: access.allowed ? '' : access.reason || '',
      };
    }),
    incomingRequests: incomingRows.map((r) => ({
      requestId: r.request_id,
      requestedAt: r.requested_at,
      user: sanitizeUser(r),
    })),
  });
});

// Get a friend's (or user's) profile card details, mutual friends, and privacy controls
router.get('/:uid/profile', (req, res) => {
  const viewerId = Number(req.user.id);
  const targetUid = String(req.params.uid || '').trim();
  const target = db.prepare('SELECT * FROM users WHERE uid = ?').get(targetUid);
  if (!target) return res.status(404).json({ error: '未找到该用户' });

  const targetId = Number(target.id);
  let friendStatus = targetId === viewerId ? 'self' : 'none';
  if (targetId !== viewerId) {
    const relation = db
      .prepare(
        `SELECT * FROM friendships
         WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`
      )
      .get(viewerId, targetId, targetId, viewerId);
    if (relation) {
      if (relation.status === 'accepted') friendStatus = 'accepted';
      else if (relation.status === 'pending') {
        friendStatus = Number(relation.requester_id) === viewerId ? 'outgoing' : 'incoming';
      }
    }
  }

  const mainWorld = db
    .prepare(`SELECT * FROM worlds WHERE owner_id = ? AND type = 'main'`)
    .get(targetId);

  const access = mainWorld
    ? canAccessWorld(mainWorld, viewerId)
    : { allowed: false, reason: '对方尚未初始化主世界' };

  const statsRow = mainWorld
    ? db
        .prepare(
          `SELECT
             COUNT(DISTINCT CASE WHEN status = 'visited' THEN city END) AS lit_cities,
             COUNT(CASE WHEN status = 'visited' THEN 1 END) AS visited_count,
             COUNT(CASE WHEN status = 'wishlist' THEN 1 END) AS wishlist_count
           FROM markers WHERE world_id = ?`
        )
        .get(mainWorld.id)
    : null;

  const memoryCount = mainWorld
    ? Number(
        db
          .prepare(`SELECT COUNT(*) AS c FROM memories WHERE world_id = ? AND parent_id IS NULL`)
          .get(mainWorld.id)?.c || 0
      )
    : 0;

  const recentCities =
    mainWorld && access.allowed
      ? db
          .prepare(
            `SELECT city, MAX(created_at) AS latest_at
             FROM markers
             WHERE world_id = ? AND status = 'visited'
             GROUP BY city
             ORDER BY latest_at DESC
             LIMIT 8`
          )
          .all(mainWorld.id)
          .map((r) => r.city)
      : [];

  const mutualFriends = getMutualFriends(viewerId, targetId);

  const sharedWorlds =
    targetId === viewerId
      ? []
      : db
          .prepare(
            `SELECT w.id, w.name, w.code
             FROM worlds w
             JOIN world_members m1 ON m1.world_id = w.id AND m1.user_id = ?
             JOIN world_members m2 ON m2.world_id = w.id AND m2.user_id = ?
             WHERE w.type = 'custom'
             ORDER BY w.created_at DESC
             LIMIT 6`
          )
          .all(viewerId, targetId)
          .map((w) => ({ id: Number(w.id), name: w.name, code: w.code }));

  res.json({
    profile: {
      user: sanitizeUser(target),
      isFriend: friendStatus === 'accepted',
      friendStatus,
      mainWorldId: mainWorld?.id || null,
      blockedFromMyMainWorld: isBlockedFromMainWorld(viewerId, targetId),
      canVisitTheirMainWorld: Boolean(access.allowed),
      visitDenyReason: access.allowed ? '' : access.reason || '',
      stats: {
        litCities: Number(statsRow?.lit_cities || 0),
        visitedCount: Number(statsRow?.visited_count || 0),
        wishlistCount: Number(statsRow?.wishlist_count || 0),
        memoryCount,
      },
      recentCities,
      mutualFriends,
      mutualFriendCount: mutualFriends.length,
      sharedWorlds,
    },
  });
});

// Toggle "do not let this friend enter my main world"
router.put('/:userId/block-main-world', (req, res) => {
  const ownerId = Number(req.user.id);
  const targetUserId = Number(req.params.userId);
  const blocked = Boolean(req.body?.blocked);

  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: '无效的用户 ID' });
  }
  if (targetUserId === ownerId) {
    return res.status(400).json({ error: '不能对自己设置访问限制' });
  }
  const target = db.prepare('SELECT id, nickname FROM users WHERE id = ?').get(targetUserId);
  if (!target) {
    return res.status(404).json({ error: '用户不存在' });
  }

  if (blocked) {
    db.prepare('INSERT OR IGNORE INTO main_world_blocks (owner_id, blocked_user_id) VALUES (?, ?)').run(
      ownerId,
      targetUserId
    );
  } else {
    db.prepare('DELETE FROM main_world_blocks WHERE owner_id = ? AND blocked_user_id = ?').run(
      ownerId,
      targetUserId
    );
  }

  res.json({
    ok: true,
    userId: targetUserId,
    blocked,
    blockedUserIds: getBlockedMainWorldUserIds(ownerId),
  });
});

// Send friend request by UID
router.post('/request', (req, res) => {
  const targetUid = String(req.body?.uid || '').trim();
  const target = db.prepare('SELECT * FROM users WHERE uid = ?').get(targetUid);
  if (!target) return res.status(404).json({ error: '未找到该 UID 用户' });
  if (Number(target.id) === Number(req.user.id)) {
    return res.status(400).json({ error: '不能添加自己为好友' });
  }
  if (areFriends(req.user.id, target.id)) {
    return res.status(409).json({ error: '你们已经是好友了' });
  }

  // Check if target already sent us a request -> auto-accept!
  const reverse = db
    .prepare(`SELECT * FROM friendships WHERE requester_id = ? AND addressee_id = ? AND status = 'pending'`)
    .get(target.id, req.user.id);

  if (reverse) {
    db.prepare(`UPDATE friendships SET status = 'accepted' WHERE id = ?`).run(reverse.id);
    createNotification({
      userId: target.id,
      actorId: req.user.id,
      type: 'friend_accepted',
      title: `${req.user.nickname} 已同意你的好友申请`,
      body: '现在可以互相访问主世界并一起共建地图啦！',
    });
    pushToUsers([target.id], { type: 'notification', title: `${req.user.nickname} 已成为你的好友` });
    return res.json({ status: 'accepted', message: '对方也向你发过申请，已自动成为好友！' });
  }

  const existing = db
    .prepare(`SELECT * FROM friendships WHERE requester_id = ? AND addressee_id = ?`)
    .get(req.user.id, target.id);

  if (existing) {
    db.prepare(`UPDATE friendships SET status = 'pending', created_at = datetime('now', 'localtime') WHERE id = ?`).run(
      existing.id
    );
  } else {
    db.prepare(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES (?, ?, 'pending')`).run(
      req.user.id,
      target.id
    );
  }

  createNotification({
    userId: target.id,
    actorId: req.user.id,
    type: 'friend_request',
    title: `${req.user.nickname} (UID: ${req.user.uid}) 请求添加你为好友`,
    body: '前往「好友」页面同意后即可互相访问主世界',
  });
  pushToUsers([target.id], { type: 'notification', title: `${req.user.nickname} 请求添加你为好友` });

  res.status(201).json({ status: 'pending', message: '好友申请已发送' });
});

// Accept or reject friend request
router.post('/requests/:requestId/respond', (req, res) => {
  const requestId = Number(req.params.requestId);
  const action = req.body?.action === 'accept' ? 'accepted' : 'rejected';
  const row = db
    .prepare(`SELECT * FROM friendships WHERE id = ? AND addressee_id = ? AND status = 'pending'`)
    .get(requestId, req.user.id);

  if (!row) return res.status(404).json({ error: '好友申请不存在或已处理' });

  db.prepare('UPDATE friendships SET status = ? WHERE id = ?').run(action, requestId);

  if (action === 'accepted') {
    createNotification({
      userId: row.requester_id,
      actorId: req.user.id,
      type: 'friend_accepted',
      title: `${req.user.nickname} 同意了你的好友申请`,
      body: '快去对方的星空主世界看看吧 ✨',
    });
    pushToUsers([row.requester_id], { type: 'notification', title: `${req.user.nickname} 同意了你的好友申请` });
  }

  res.json({ ok: true, status: action });
});

export default router;
