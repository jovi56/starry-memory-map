import { Router } from 'express';
import { areFriends, canAccessWorld, db } from '../db.js';
import { authMiddleware, sanitizeUser } from '../auth.js';
import { pushToUsers } from '../ws.js';

const router = Router();
router.use(authMiddleware);

// Get unread counts for badge
router.get('/unread', (req, res) => {
  const userId = req.user.id;
  const unreadNotifs = db
    .prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(userId).c;
  const unreadDms = db
    .prepare('SELECT COUNT(*) AS c FROM private_messages WHERE receiver_id = ? AND is_read = 0')
    .get(userId).c;
  res.json({
    unreadNotifications: Number(unreadNotifs || 0),
    unreadDms: Number(unreadDms || 0),
    total: Number(unreadNotifs || 0) + Number(unreadDms || 0),
  });
});

// List World Activity Notifications
router.get('/notifications', (req, res) => {
  const rows = db
    .prepare(
      `SELECT n.*, u.nickname AS actor_nickname, u.avatar_color AS actor_avatar_color, w.name AS world_name
       FROM notifications n
       LEFT JOIN users u ON u.id = n.actor_id
       LEFT JOIN worlds w ON w.id = n.world_id
       WHERE n.user_id = ?
       ORDER BY n.created_at DESC
       LIMIT 50`
    )
    .all(req.user.id);

  res.json({
    notifications: rows.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      body: r.body || '',
      worldId: r.world_id,
      worldName: r.world_name || '',
      markerId: r.marker_id,
      isRead: Boolean(r.is_read),
      actorNickname: r.actor_nickname || '',
      actorAvatarColor: r.actor_avatar_color || 'linear-gradient(135deg,#38bdf8,#6366f1)',
      createdAt: r.created_at,
    })),
  });
});

router.post('/notifications/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

// List World Chat Channels (user's own Main World + all joined Custom Worlds)
router.get('/worlds', (req, res) => {
  const userId = req.user.id;
  const worlds = db
    .prepare(
      `SELECT w.*,
              (SELECT wm2.content FROM world_messages wm2 WHERE wm2.world_id = w.id ORDER BY wm2.id DESC LIMIT 1) AS last_message,
              (SELECT wm2.created_at FROM world_messages wm2 WHERE wm2.world_id = w.id ORDER BY wm2.id DESC LIMIT 1) AS last_time,
              (SELECT COUNT(*) FROM world_members mem WHERE mem.world_id = w.id) AS member_count
       FROM worlds w
       JOIN world_members wm ON wm.world_id = w.id
       WHERE wm.user_id = ?
       ORDER BY COALESCE(last_time, w.created_at) DESC`
    )
    .all(userId);

  res.json({
    channels: worlds.map((w) => ({
      worldId: w.id,
      code: w.code,
      type: w.type,
      name: w.name,
      memberCount: Number(w.member_count || 1),
      lastMessage: w.last_message || '还没有消息，快来开启旅行讨论吧～',
      lastTime: w.last_time || w.created_at,
    })),
  });
});

// Get messages inside a World chat (Main World guestbook or Custom World group chat)
router.get('/worlds/:worldId', (req, res) => {
  const worldId = Number(req.params.worldId);
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed) return res.status(403).json({ error: access.reason });

  const rows = db
    .prepare(
      `SELECT m.*, u.uid, u.nickname, u.avatar_color
       FROM world_messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.world_id = ?
       ORDER BY m.id ASC
       LIMIT 100`
    )
    .all(worldId);

  res.json({
    messages: rows.map((r) => ({
      id: r.id,
      worldId: r.world_id,
      sender: {
        id: r.sender_id,
        uid: r.uid,
        nickname: r.nickname,
        avatarColor: r.avatar_color,
      },
      content: r.content,
      createdAt: r.created_at,
    })),
  });
});

// Send a message to a World chat
router.post('/worlds/:worldId', (req, res) => {
  const worldId = Number(req.params.worldId);
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed) return res.status(403).json({ error: access.reason });

  const content = String(req.body?.content || '').trim();
  if (!content) return res.status(400).json({ error: '消息不能为空' });

  const result = db
    .prepare('INSERT INTO world_messages (world_id, sender_id, content) VALUES (?, ?, ?)')
    .run(worldId, req.user.id, content.slice(0, 600));

  const msg = {
    id: Number(result.lastInsertRowid),
    worldId,
    sender: {
      id: req.user.id,
      uid: req.user.uid,
      nickname: req.user.nickname,
      avatarColor: req.user.avatar_color,
    },
    content: content.slice(0, 600),
    createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
  };

  const memberIds = db
    .prepare('SELECT user_id FROM world_members WHERE world_id = ?')
    .all(worldId)
    .map((r) => r.user_id);
  if (!memberIds.includes(world.owner_id)) memberIds.push(world.owner_id);

  pushToUsers(memberIds, { type: 'world_message', message: msg });
  res.status(201).json({ message: msg });
});

// List Private DM conversations (all friends with latest message & unread count)
router.get('/dm/conversations', (req, res) => {
  const userId = req.user.id;
  const friends = db
    .prepare(
      `SELECT u.*
       FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
       WHERE f.status = 'accepted' AND (f.requester_id = ? OR f.addressee_id = ?)`
    )
    .all(userId, userId, userId);

  const conversations = friends.map((friend) => {
    const last = db
      .prepare(
        `SELECT * FROM private_messages
         WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
         ORDER BY id DESC LIMIT 1`
      )
      .get(userId, friend.id, friend.id, userId);

    const unread = db
      .prepare(
        `SELECT COUNT(*) AS c FROM private_messages
         WHERE sender_id = ? AND receiver_id = ? AND is_read = 0`
      )
      .get(friend.id, userId).c;

    return {
      peer: sanitizeUser(friend),
      lastMessage: last?.content || '点击发送私信，一起约伴旅行吧 ✨',
      lastTime: last?.created_at || '',
      unreadCount: Number(unread || 0),
    };
  });

  conversations.sort((a, b) => (b.lastTime || '').localeCompare(a.lastTime || ''));
  res.json({ conversations });
});

// Get DM thread with a specific friend
router.get('/dm/:peerId', (req, res) => {
  const peerId = Number(req.params.peerId);
  if (!areFriends(req.user.id, peerId)) {
    return res.status(403).json({ error: '添加好友后即可发起私信' });
  }

  db.prepare('UPDATE private_messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ?').run(
    peerId,
    req.user.id
  );

  const rows = db
    .prepare(
      `SELECT pm.*, u.uid, u.nickname, u.avatar_color
       FROM private_messages pm
       JOIN users u ON u.id = pm.sender_id
       WHERE (pm.sender_id = ? AND pm.receiver_id = ?) OR (pm.sender_id = ? AND pm.receiver_id = ?)
       ORDER BY pm.id ASC
       LIMIT 100`
    )
    .all(req.user.id, peerId, peerId, req.user.id);

  res.json({
    messages: rows.map((r) => ({
      id: r.id,
      senderId: r.sender_id,
      receiverId: r.receiver_id,
      sender: {
        id: r.sender_id,
        uid: r.uid,
        nickname: r.nickname,
        avatarColor: r.avatar_color,
      },
      content: r.content,
      createdAt: r.created_at,
    })),
  });
});

// Send a Private DM
router.post('/dm/:peerId', (req, res) => {
  const peerId = Number(req.params.peerId);
  if (!areFriends(req.user.id, peerId)) {
    return res.status(403).json({ error: '添加好友后即可发送私信' });
  }
  const content = String(req.body?.content || '').trim();
  if (!content) return res.status(400).json({ error: '消息不能为空' });

  const result = db
    .prepare('INSERT INTO private_messages (sender_id, receiver_id, content) VALUES (?, ?, ?)')
    .run(req.user.id, peerId, content.slice(0, 600));

  const msg = {
    id: Number(result.lastInsertRowid),
    senderId: req.user.id,
    receiverId: peerId,
    sender: {
      id: req.user.id,
      uid: req.user.uid,
      nickname: req.user.nickname,
      avatarColor: req.user.avatar_color,
    },
    content: content.slice(0, 600),
    createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
  };

  pushToUsers([req.user.id, peerId], { type: 'private_message', message: msg });
  res.status(201).json({ message: msg });
});

export default router;
