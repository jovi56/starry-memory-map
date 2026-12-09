import { Router } from 'express';
import { areFriends, createNotification, db } from '../db.js';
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
  const friendRows = db
    .prepare(
      `SELECT u.*,
              w.id AS main_world_id,
              (SELECT COUNT(DISTINCT city) FROM markers m WHERE m.world_id = w.id AND m.status = 'visited') AS lit_cities,
              (SELECT COUNT(*) FROM markers m WHERE m.world_id = w.id AND m.status = 'visited') AS visited_count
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
    friends: friendRows.map((r) => ({
      ...sanitizeUser(r),
      mainWorldId: r.main_world_id,
      litCities: Number(r.lit_cities || 0),
      visitedCount: Number(r.visited_count || 0),
    })),
    incomingRequests: incomingRows.map((r) => ({
      requestId: r.request_id,
      requestedAt: r.requested_at,
      user: sanitizeUser(r),
    })),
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
