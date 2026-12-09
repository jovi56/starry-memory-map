import { Router } from 'express';
import { canAccessWorld, createNotification, db } from '../db.js';
import { authMiddleware, optionalAuthMiddleware } from '../auth.js';
import { pushToUsers } from '../ws.js';

const router = Router();

function canViewWorldFun(world, viewerId, shareCode) {
  if (!world) return { allowed: false, reason: '世界不存在' };
  if (viewerId) {
    const access = canAccessWorld(world, viewerId);
    if (access.allowed) return { allowed: true, canEdit: access.canEdit };
    if (world.type === 'custom' && shareCode && shareCode === world.code) {
      return { allowed: true, canEdit: false };
    }
    return { allowed: false, reason: access.reason || '无权访问该世界' };
  }
  if (world.type === 'custom' && shareCode && shareCode === world.code) {
    return { allowed: true, canEdit: false };
  }
  if (world.type === 'main') {
    const owner = db.prepare('SELECT main_world_privacy FROM users WHERE id = ?').get(world.owner_id);
    if ((owner?.main_world_privacy || 'friends') === 'public') {
      return { allowed: true, canEdit: false };
    }
  }
  return { allowed: false, reason: '该世界未对访客开放' };
}

function serializeCapsule(row, viewerId) {
  const wishRows = db
    .prepare(
      `SELECT cw.user_id, cw.wish_note, cw.created_at, u.nickname, u.avatar_color
       FROM capsule_wishes cw
       JOIN users u ON u.id = cw.user_id
       WHERE cw.capsule_id = ?
       ORDER BY cw.created_at ASC`
    )
    .all(row.id);

  const wishCount = wishRows.length;
  const wishedByMe = viewerId !== null && wishRows.some((w) => Number(w.user_id) === Number(viewerId));
  const nowIso = new Date().toISOString().slice(0, 10);

  let unlocked = Boolean(row.is_force_opened);
  if (!unlocked) {
    if (row.unlock_type === 'date' && row.unlock_at) {
      unlocked = nowIso >= String(row.unlock_at).slice(0, 10);
    } else if (row.unlock_type === 'wishes') {
      unlocked = wishCount >= Number(row.required_wishes || 3);
    }
  }

  const isCreator = viewerId !== null && Number(row.creator_id) === Number(viewerId);

  return {
    id: row.id,
    worldId: row.world_id,
    creatorId: row.creator_id,
    creator: {
      id: row.creator_id,
      uid: row.creator_uid,
      nickname: row.creator_nickname,
      avatarColor: row.creator_avatar_color,
    },
    province: row.province || '',
    city: row.city,
    town: row.town || '',
    placeName: row.place_name,
    lng: Number(row.lng),
    lat: Number(row.lat),
    title: row.title,
    secretMessage: unlocked ? row.secret_message : null,
    unlockType: row.unlock_type,
    unlockAt: row.unlock_at || '',
    requiredWishes: Number(row.required_wishes || 3),
    wishCount,
    wishedByMe,
    wishUsers: wishRows.map((w) => ({
      id: w.user_id,
      nickname: w.nickname,
      avatarColor: w.avatar_color,
      wishNote: w.wish_note || '',
    })),
    unlocked,
    canForceOpen: isCreator && !unlocked,
    createdAt: row.created_at,
  };
}

// List all time capsules in a world (redacting sealed messages on server!)
router.get('/world/:worldId/capsules', optionalAuthMiddleware, (req, res) => {
  const worldId = Number(req.params.worldId);
  const shareCode = String(req.query.shareCode || '').trim();
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const viewerId = req.user ? req.user.id : null;
  const access = canViewWorldFun(world, viewerId, shareCode);
  if (!access.allowed) return res.status(403).json({ error: access.reason });

  const rows = db
    .prepare(
      `SELECT tc.*, u.uid AS creator_uid, u.nickname AS creator_nickname, u.avatar_color AS creator_avatar_color
       FROM time_capsules tc
       JOIN users u ON u.id = tc.creator_id
       WHERE tc.world_id = ?
       ORDER BY tc.created_at DESC`
    )
    .all(worldId);

  const capsules = rows.map((r) => serializeCapsule(r, viewerId));
  res.json({ capsules });
});

// Bury a new Time Capsule at a real China location
router.post('/world/:worldId/capsules', authMiddleware, (req, res) => {
  const worldId = Number(req.params.worldId);
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed || !access.canEdit) {
    return res.status(403).json({ error: access.reason || '你没有权限在此世界埋下时光胶囊' });
  }

  const {
    province,
    city,
    town,
    placeName,
    lng,
    lat,
    title,
    secretMessage,
    unlockType,
    unlockAt,
    requiredWishes,
  } = req.body || {};

  if (!city || lng === undefined || lat === undefined) {
    return res.status(400).json({ error: '请选择时光胶囊的埋藏地点' });
  }
  const cleanTitle = String(title || '').trim().slice(0, 40);
  const cleanSecret = String(secretMessage || '').trim().slice(0, 600);
  if (!cleanTitle || !cleanSecret) {
    return res.status(400).json({ error: '请填写胶囊标题和封存的秘密寄语' });
  }

  const cleanType = unlockType === 'date' ? 'date' : 'wishes';
  const cleanDate =
    cleanType === 'date'
      ? String(unlockAt || '').trim().slice(0, 10) ||
        new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
      : '';
  const cleanReqWishes =
    cleanType === 'wishes' ? Math.min(10, Math.max(1, Number(requiredWishes || 3))) : 1;

  const cleanTown = String(town || '').trim();
  const cleanPlace = String(placeName || (cleanTown ? `${city}·${cleanTown}` : city)).trim().slice(0, 80);

  const inserted = db
    .prepare(
      `INSERT INTO time_capsules
       (world_id, creator_id, province, city, town, place_name, lng, lat, title, secret_message, unlock_type, unlock_at, required_wishes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      worldId,
      req.user.id,
      String(province || ''),
      String(city),
      cleanTown,
      cleanPlace,
      Number(lng),
      Number(lat),
      cleanTitle,
      cleanSecret,
      cleanType,
      cleanDate,
      cleanReqWishes
    );

  const capsuleId = Number(inserted.lastInsertRowid);

  // Notify world members
  const recipients = new Set();
  if (world.type === 'custom') {
    const members = db
      .prepare('SELECT user_id FROM world_members WHERE world_id = ? AND user_id != ?')
      .all(worldId, req.user.id);
    for (const m of members) recipients.add(m.user_id);
  } else if (world.owner_id !== req.user.id) {
    recipients.add(world.owner_id);
  }

  const notifTitle = `⏳ ${req.user.nickname} 在「${cleanPlace}」埋下了一颗时光胶囊`;
  const notifBody =
    cleanType === 'wishes'
      ? `《${cleanTitle}》· 集满 ${cleanReqWishes} 位好友祈愿即可启封！`
      : `《${cleanTitle}》· 约定 ${cleanDate} 启封`;

  for (const uid of recipients) {
    createNotification({
      userId: uid,
      actorId: req.user.id,
      worldId,
      type: 'capsule_buried',
      title: notifTitle,
      body: notifBody,
    });
  }
  if (recipients.size > 0) {
    pushToUsers(Array.from(recipients), { type: 'notification', worldId, title: notifTitle });
  }

  const row = db
    .prepare(
      `SELECT tc.*, u.uid AS creator_uid, u.nickname AS creator_nickname, u.avatar_color AS creator_avatar_color
       FROM time_capsules tc
       JOIN users u ON u.id = tc.creator_id
       WHERE tc.id = ?`
    )
    .get(capsuleId);

  res.status(201).json({ capsule: serializeCapsule(row, req.user.id) });
});

// Send a wish to help unlock a Time Capsule
router.post('/capsules/:capsuleId/wish', authMiddleware, (req, res) => {
  const capsuleId = Number(req.params.capsuleId);
  const row = db
    .prepare(
      `SELECT tc.*, u.uid AS creator_uid, u.nickname AS creator_nickname, u.avatar_color AS creator_avatar_color
       FROM time_capsules tc
       JOIN users u ON u.id = tc.creator_id
       WHERE tc.id = ?`
    )
    .get(capsuleId);
  if (!row) return res.status(404).json({ error: '时光胶囊不存在' });

  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(row.world_id);
  if (world.type === 'custom') {
    db.prepare(`INSERT OR IGNORE INTO world_members (world_id, user_id, role) VALUES (?, ?, 'member')`).run(
      world.id,
      req.user.id
    );
  } else {
    const access = canAccessWorld(world, req.user.id);
    if (!access.allowed) return res.status(403).json({ error: access.reason });
  }

  const before = serializeCapsule(row, req.user.id);
  const wishNote = String(req.body?.wishNote || '祈愿早日重逢 ✨').trim().slice(0, 60);

  db.prepare(
    `INSERT OR REPLACE INTO capsule_wishes (capsule_id, user_id, wish_note) VALUES (?, ?, ?)`
  ).run(capsuleId, req.user.id, wishNote);

  const after = serializeCapsule(row, req.user.id);
  const justUnlocked = !before.unlocked && after.unlocked;

  if (justUnlocked) {
    const notifTitle = `🔓 祈愿集满！${row.place_name} 的时光胶囊《${row.title}》已启封！`;
    const targets = new Set();
    if (row.creator_id !== req.user.id) targets.add(row.creator_id);
    if (world.owner_id !== req.user.id) targets.add(world.owner_id);
    for (const uid of targets) {
      createNotification({
        userId: uid,
        actorId: req.user.id,
        worldId: world.id,
        type: 'capsule_unlocked',
        title: notifTitle,
        body: `${req.user.nickname} 投下了最后一份星光祈愿，快去拆封查看秘密寄语！`,
      });
    }
    if (targets.size > 0) {
      pushToUsers(Array.from(targets), { type: 'notification', worldId: world.id, title: notifTitle });
    }
  }

  res.json({ capsule: after, justUnlocked });
});

// Creator can force-open their own sealed capsule early
router.post('/capsules/:capsuleId/open', authMiddleware, (req, res) => {
  const capsuleId = Number(req.params.capsuleId);
  const row = db
    .prepare(
      `SELECT tc.*, u.uid AS creator_uid, u.nickname AS creator_nickname, u.avatar_color AS creator_avatar_color
       FROM time_capsules tc
       JOIN users u ON u.id = tc.creator_id
       WHERE tc.id = ?`
    )
    .get(capsuleId);
  if (!row) return res.status(404).json({ error: '时光胶囊不存在' });
  if (Number(row.creator_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: '只有埋下胶囊的星旅人可以提前拆封' });
  }

  db.prepare('UPDATE time_capsules SET is_force_opened = 1 WHERE id = ?').run(capsuleId);
  const updated = db
    .prepare(
      `SELECT tc.*, u.uid AS creator_uid, u.nickname AS creator_nickname, u.avatar_color AS creator_avatar_color
       FROM time_capsules tc
       JOIN users u ON u.id = tc.creator_id
       WHERE tc.id = ?`
    )
    .get(capsuleId);

  res.json({ capsule: serializeCapsule(updated, req.user.id), justUnlocked: true });
});

// --- Wishlist Group Voting (up to 3 votes per user per world) ---
function buildWorldVotes(worldId, viewerId) {
  const rows = db
    .prepare(
      `SELECT v.marker_id, v.user_id, u.nickname, u.avatar_color
       FROM wishlist_votes v
       JOIN users u ON u.id = v.user_id
       WHERE v.world_id = ?
       ORDER BY v.created_at ASC`
    )
    .all(worldId);

  const byMarker = {};
  const myVotedMarkerIds = [];

  for (const r of rows) {
    const mid = String(r.marker_id);
    if (!byMarker[mid]) {
      byMarker[mid] = { count: 0, voters: [] };
    }
    byMarker[mid].count += 1;
    byMarker[mid].voters.push({
      id: r.user_id,
      nickname: r.nickname,
      avatarColor: r.avatar_color,
    });
    if (viewerId !== null && Number(r.user_id) === Number(viewerId)) {
      myVotedMarkerIds.push(Number(r.marker_id));
    }
  }

  return {
    byMarker,
    myVotedMarkerIds,
    maxVotesPerUser: 3,
  };
}

router.get('/world/:worldId/votes', optionalAuthMiddleware, (req, res) => {
  const worldId = Number(req.params.worldId);
  const shareCode = String(req.query.shareCode || '').trim();
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const viewerId = req.user ? req.user.id : null;
  const access = canViewWorldFun(world, viewerId, shareCode);
  if (!access.allowed) return res.status(403).json({ error: access.reason });

  res.json(buildWorldVotes(worldId, viewerId));
});

router.post('/world/:worldId/votes/:markerId', authMiddleware, (req, res) => {
  const worldId = Number(req.params.worldId);
  const markerId = Number(req.params.markerId);
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  if (!world) return res.status(404).json({ error: '世界不存在' });

  if (world.type === 'custom') {
    db.prepare(`INSERT OR IGNORE INTO world_members (world_id, user_id, role) VALUES (?, ?, 'member')`).run(
      world.id,
      req.user.id
    );
  } else {
    const access = canAccessWorld(world, req.user.id);
    if (!access.allowed) return res.status(403).json({ error: access.reason });
  }

  const marker = db
    .prepare(`SELECT id, place_name FROM markers WHERE id = ? AND world_id = ?`)
    .get(markerId, worldId);
  if (!marker) return res.status(404).json({ error: '目标地点不存在' });

  const existing = db
    .prepare('SELECT 1 FROM wishlist_votes WHERE world_id = ? AND marker_id = ? AND user_id = ?')
    .get(worldId, markerId, req.user.id);

  let voted = false;
  if (existing) {
    db.prepare('DELETE FROM wishlist_votes WHERE world_id = ? AND marker_id = ? AND user_id = ?').run(
      worldId,
      markerId,
      req.user.id
    );
    voted = false;
  } else {
    const currentCount = Number(
      db
        .prepare('SELECT COUNT(*) AS c FROM wishlist_votes WHERE world_id = ? AND user_id = ?')
        .get(worldId, req.user.id)?.c || 0
    );
    if (currentCount >= 3) {
      return res.status(400).json({ error: '每人最多投 3 票，先取消一个再换投吧 ✨' });
    }
    db.prepare('INSERT INTO wishlist_votes (world_id, marker_id, user_id) VALUES (?, ?, ?)').run(
      worldId,
      markerId,
      req.user.id
    );
    voted = true;
  }

  res.json({ voted, ...buildWorldVotes(worldId, req.user.id) });
});

export default router;
