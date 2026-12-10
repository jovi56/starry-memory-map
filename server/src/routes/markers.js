import { Router } from 'express';
import {
  canAccessWorld,
  canViewMarker,
  createNotification,
  db,
  getMarkerVisibilityUserIds,
  MARKER_VISIBILITY_VALUES,
  resolveUserMarkerStyle,
  setMarkerVisibilityUsers,
} from '../db.js';
import { authMiddleware } from '../auth.js';
import { pushToUsers } from '../ws.js';
import { reverseGeocodeWorld, searchRealWorldLocations } from '../services/geocoder.js';
import { buildMarkerReactions, getWorldMarkersWithGlow } from '../services/worldSerializer.js';

const router = Router();
router.use(authMiddleware);

// Search real global locations (countries, provinces, cities, districts, towns, villages, streets & POIs)
router.get('/locations/search', async (req, res) => {
  try {
    const q = String(req.query.q || '');
    const locations = await searchRealWorldLocations(q);
    res.json({ locations });
  } catch {
    res.json({ locations: [] });
  }
});

// Real global reverse geocoding from WGS-84 lng/lat to exact town/village/street
router.get('/locations/nearest', async (req, res) => {
  const lng = Number(req.query.lng);
  const lat = Number(req.query.lat);
  if (Number.isNaN(lng) || Number.isNaN(lat)) {
    return res.status(400).json({ error: '无效的经纬度坐标' });
  }
  const info = await reverseGeocodeWorld(lng, lat);
  res.json(info);
});

router.get('/locations/reverse', async (req, res) => {
  const lng = Number(req.query.lng);
  const lat = Number(req.query.lat);
  if (Number.isNaN(lng) || Number.isNaN(lat)) {
    return res.status(400).json({ error: '无效的经纬度坐标' });
  }
  const info = await reverseGeocodeWorld(lng, lat);
  res.json(info);
});

// Batch reverse geocode WGS-84 EXIF coordinates (up to 30 points, concurrency 3, deduplicated nearby)
router.post('/locations/reverse-batch', async (req, res) => {
  const points = Array.isArray(req.body?.points) ? req.body.points.slice(0, 30) : [];
  if (points.length === 0) {
    return res.json({ results: [] });
  }

  const cache = new Map();
  const results = new Array(points.length);
  let cursor = 0;

  async function worker() {
    while (cursor < points.length) {
      const idx = cursor++;
      const pt = points[idx];
      const lng = Number(pt?.lng);
      const lat = Number(pt?.lat);
      if (Number.isNaN(lng) || Number.isNaN(lat)) {
        results[idx] = { id: pt?.id ?? idx, error: '无效坐标' };
        continue;
      }
      const key = `${lng.toFixed(2)},${lat.toFixed(2)}`;
      let info = cache.get(key);
      if (!info) {
        try {
          info = await reverseGeocodeWorld(lng, lat);
        } catch {
          info = {
            province: '世界',
            city: '旅途足迹',
            town: '',
            landmark: '星空坐标',
            lng,
            lat,
          };
        }
        cache.set(key, info);
      }
      const town = String(info.town || info.district || '').trim();
      const placeName = town ? `${info.city}·${town}` : info.landmark || info.city;
      results[idx] = {
        id: pt?.id ?? idx,
        province: info.province || '',
        city: info.city || '旅途足迹',
        district: info.district || '',
        town,
        address: info.address || '',
        landmark: info.landmark || placeName,
        placeName,
        lng,
        lat,
      };
    }
  }

  await Promise.all([worker(), worker(), worker()]);
  res.json({ results });
});

// Batch create markers + initial photo memories from EXIF album import
router.post('/world/:worldId/batch', (req, res) => {
  const worldId = Number(req.params.worldId);
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed || !access.canEdit) {
    return res.status(403).json({ error: access.reason || '你没有权限在此世界批量点亮星标' });
  }

  const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 30) : [];
  if (items.length === 0) {
    return res.status(400).json({ error: '请至少保留 1 个待点亮地点' });
  }

  const insertMarkerStmt = db.prepare(
    `INSERT INTO markers (world_id, creator_id, province, city, town, place_name, lng, lat, status, visited_at, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'visited', ?, ?)`
  );
  const insertMemoryStmt = db.prepare(
    `INSERT INTO memories (marker_id, world_id, author_id, parent_id, reply_to_user_id, content, images_json, tags_json, visit_date, visibility)
     VALUES (?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)`
  );

  const createdIds = [];
  const litCitySet = new Set();

  for (const item of items) {
    const lng = Number(item?.lng);
    const lat = Number(item?.lat);
    const city = String(item?.city || '').trim();
    if (!city || Number.isNaN(lng) || Number.isNaN(lat)) continue;

    const province = String(item?.province || '').trim();
    const town = String(item?.town || '').trim();
    const placeName = String(item?.placeName || (town ? `${city}·${town}` : city)).trim().slice(0, 80);
    const visitedAt = String(item?.visitedAt || new Date().toISOString().slice(0, 10)).slice(0, 20);
    const note = String(item?.note || '由相册足迹一键点亮的星空坐标 ✨').trim().slice(0, 200);
    const images = Array.isArray(item?.images)
      ? item.images.filter((u) => typeof u === 'string' && u.length > 0).slice(0, 9)
      : [];
    const visibility = ['public', 'friends', 'private'].includes(item?.visibility)
      ? item.visibility
      : 'public';
    const tags = Array.isArray(item?.tags) && item.tags.length > 0 ? item.tags.slice(0, 4) : ['相册点亮'];

    const resInsert = insertMarkerStmt.run(
      worldId,
      req.user.id,
      province,
      city,
      town,
      placeName,
      lng,
      lat,
      visitedAt,
      note
    );
    const markerId = Number(resInsert.lastInsertRowid);
    createdIds.push(markerId);
    litCitySet.add(city);

    if (images.length > 0 || note) {
      insertMemoryStmt.run(
        markerId,
        worldId,
        req.user.id,
        note,
        JSON.stringify(images),
        JSON.stringify(tags),
        visitedAt,
        visibility
      );
    }
  }

  if (createdIds.length === 0) {
    return res.status(400).json({ error: '没有可导入的有效坐标地点' });
  }

  // Notify world members in one clean summary notification
  const recipients = new Set();
  if (world.type === 'custom') {
    const members = db
      .prepare('SELECT user_id FROM world_members WHERE world_id = ? AND user_id != ?')
      .all(worldId, req.user.id);
    for (const m of members) recipients.add(m.user_id);
  } else if (world.owner_id !== req.user.id) {
    recipients.add(world.owner_id);
  }

  const title = `📸 ${req.user.nickname} 在「${world.name}」通过相册一键点亮了 ${createdIds.length} 处星标！`;
  const body = `覆盖 ${Array.from(litCitySet).slice(0, 4).join('、')}${litCitySet.size > 4 ? ' 等城市' : ''}`;
  for (const uid of recipients) {
    createNotification({
      userId: uid,
      actorId: req.user.id,
      worldId,
      markerId: createdIds[0],
      type: 'marker_added',
      title,
      body,
    });
  }
  if (recipients.size > 0) {
    pushToUsers(Array.from(recipients), {
      type: 'notification',
      worldId,
      markerId: createdIds[0],
      title,
    });
  }

  const { markers, cityGlow } = getWorldMarkersWithGlow(worldId, req.user.id);
  res.status(201).json({
    createdCount: createdIds.length,
    litCitiesAdded: Array.from(litCitySet),
    markers,
    cityGlow,
  });
});

// List all markers in a specific world (STRICTLY ISOLATED by world_id) + city brightness aggregation
router.get('/world/:worldId', (req, res) => {
  const worldId = Number(req.params.worldId);
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed) {
    return res.status(403).json({ error: access.reason });
  }

  const { markers, cityGlow } = getWorldMarkersWithGlow(worldId, req.user.id);
  res.json({ markers, cityGlow, canEdit: access.canEdit });
});

// Create a marker in a world
router.post('/world/:worldId', (req, res) => {
  const worldId = Number(req.params.worldId);
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed || !access.canEdit) {
    return res.status(403).json({ error: access.reason || '你没有权限在此世界添加标记' });
  }

  const {
    province,
    city,
    town,
    placeName,
    lng,
    lat,
    status,
    visitedAt,
    note,
    visibility,
    visibilityUserIds,
  } = req.body || {};
  if (!city || lng === undefined || lat === undefined) {
    return res.status(400).json({ error: '请选择城市和具体坐标位置' });
  }
  const cleanStatus = status === 'wishlist' ? 'wishlist' : 'visited';
  const cleanTown = String(town || '').trim();
  const cleanPlaceName = String(placeName || (cleanTown ? `${city}·${cleanTown}` : city)).trim();
  const cleanVisibility = MARKER_VISIBILITY_VALUES.includes(visibility) ? visibility : 'public';
  const rawVisUserIds = Array.isArray(visibilityUserIds)
    ? visibilityUserIds
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0 && id !== Number(req.user.id))
    : [];

  if (cleanVisibility === 'selected_friends' && rawVisUserIds.length === 0) {
    return res.status(400).json({ error: '设为「部分好友可见」时，请至少选择 1 位好友' });
  }
  if (cleanVisibility === 'exclude_friends' && rawVisUserIds.length === 0) {
    return res.status(400).json({ error: '设为「不让谁看」时，请至少选择 1 位好友' });
  }

  const result = db
    .prepare(
      `INSERT INTO markers (world_id, creator_id, province, city, town, place_name, lng, lat, status, visibility, visited_at, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      worldId,
      req.user.id,
      String(province || ''),
      String(city),
      cleanTown,
      cleanPlaceName,
      Number(lng),
      Number(lat),
      cleanStatus,
      cleanVisibility,
      String(visitedAt || (cleanStatus === 'visited' ? new Date().toISOString().slice(0, 10) : '')),
      String(note || '').trim().slice(0, 200)
    );

  const markerId = Number(result.lastInsertRowid);
  const visMode =
    cleanVisibility === 'selected_friends'
      ? 'allow'
      : cleanVisibility === 'exclude_friends'
        ? 'exclude'
        : null;
  const savedVisIds = visMode
    ? setMarkerVisibilityUsers(markerId, visMode, rawVisUserIds, req.user.id)
    : [];

  const created = db
    .prepare(
      `SELECT m.*,
              u.uid AS creator_uid,
              u.nickname AS creator_nickname,
              u.avatar_color AS creator_avatar_color,
              u.avatar_url AS creator_avatar_url,
              u.marker_icon AS creator_marker_icon,
              u.marker_color AS creator_marker_color
       FROM markers m JOIN users u ON u.id = m.creator_id WHERE m.id = ?`
    )
    .get(markerId);

  // Notify world owner / members ONLY if they have permission to view this marker
  const recipients = new Set();
  if (world.type === 'custom') {
    const members = db
      .prepare('SELECT user_id FROM world_members WHERE world_id = ? AND user_id != ?')
      .all(worldId, req.user.id);
    for (const m of members) {
      if (canViewMarker(created, m.user_id)) recipients.add(m.user_id);
    }
  } else if (world.owner_id !== req.user.id && canViewMarker(created, world.owner_id)) {
    recipients.add(world.owner_id);
  }

  const actionText = cleanStatus === 'visited' ? '点亮了' : '收藏了想去地点';
  const title = `${req.user.nickname} 在「${world.name}」${actionText} ${cleanPlaceName}`;
  for (const uid of recipients) {
    createNotification({
      userId: uid,
      actorId: req.user.id,
      worldId,
      markerId,
      type: 'marker_added',
      title,
      body: String(note || '').slice(0, 80),
    });
  }
  if (recipients.size > 0) {
    pushToUsers(Array.from(recipients), { type: 'notification', worldId, markerId, title });
  }

  const creatorStyle = resolveUserMarkerStyle({
    id: created.creator_id,
    uid: created.creator_uid,
    marker_icon: created.creator_marker_icon,
    marker_color: created.creator_marker_color,
  });

  res.status(201).json({
    marker: {
      id: created.id,
      worldId: created.world_id,
      creatorId: created.creator_id,
      creator: {
        id: created.creator_id,
        uid: created.creator_uid,
        nickname: created.creator_nickname,
        avatarColor: created.creator_avatar_color,
        avatarUrl: created.creator_avatar_url || '',
        markerIcon: creatorStyle.markerIcon,
        markerColor: creatorStyle.markerColor,
      },
      province: created.province,
      city: created.city,
      town: created.town || '',
      placeName: created.place_name,
      lng: created.lng,
      lat: created.lat,
      status: created.status,
      visibility: created.visibility || 'public',
      visibilityUserIds: savedVisIds,
      visibilityTargetCount: savedVisIds.length,
      visitedAt: created.visited_at || '',
      note: created.note || '',
      memoryCount: 0,
      coverImage: null,
      reactions: buildMarkerReactions(created.id, req.user.id),
      createdAt: created.created_at,
    },
  });
});

// Low-friction 1-tap micro-interactions: 'been_here' (我也去过), 'join_wish' (带我一个+时间偏好), 'sticker' (情绪贴纸)
router.post('/:markerId/react', (req, res) => {
  const markerId = Number(req.params.markerId);
  const marker = db.prepare('SELECT * FROM markers WHERE id = ?').get(markerId);
  if (!marker) return res.status(404).json({ error: '标记不存在' });
  if (!canViewMarker(marker, req.user.id)) {
    return res.status(403).json({ error: '你暂无权限查看或互动该标记' });
  }

  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(marker.world_id);
  if (!world) return res.status(404).json({ error: '世界不存在' });

  // For custom worlds, auto-join on interaction so Moments visitors convert smoothly
  if (world.type === 'custom') {
    const isMember = db
      .prepare('SELECT 1 FROM world_members WHERE world_id = ? AND user_id = ?')
      .get(world.id, req.user.id);
    if (!isMember) {
      db.prepare(`INSERT OR IGNORE INTO world_members (world_id, user_id, role) VALUES (?, ?, 'member')`).run(
        world.id,
        req.user.id
      );
    }
  } else {
    const access = canAccessWorld(world, req.user.id);
    if (!access.allowed) {
      return res.status(403).json({ error: access.reason });
    }
  }

  const { type, meta } = req.body || {};
  const allowedTypes = ['been_here', 'join_wish', 'sticker'];
  if (!allowedTypes.includes(type)) {
    return res.status(400).json({ error: '不支持的互动类型' });
  }

  let active = false;
  let notifyTitle = '';
  let notifyBody = '';

  if (type === 'been_here') {
    const existing = db
      .prepare(`SELECT id FROM marker_reactions WHERE marker_id = ? AND user_id = ? AND type = 'been_here'`)
      .get(markerId, req.user.id);
    if (existing) {
      db.prepare('DELETE FROM marker_reactions WHERE id = ?').run(existing.id);
      active = false;
    } else {
      db.prepare(`INSERT INTO marker_reactions (marker_id, user_id, type, meta) VALUES (?, ?, 'been_here', '')`).run(
        markerId,
        req.user.id
      );
      active = true;
      notifyTitle = `✨ ${req.user.nickname} 点亮了「我也去过 ${marker.place_name}」`;
      notifyBody = `${marker.city} 的星光亮度更亮了一层！`;
    }
  } else if (type === 'join_wish') {
    const timing = String(meta || '随时出发').trim().slice(0, 16) || '随时出发';
    const existing = db
      .prepare(`SELECT id, meta FROM marker_reactions WHERE marker_id = ? AND user_id = ? AND type = 'join_wish'`)
      .get(markerId, req.user.id);
    if (existing && (!meta || existing.meta === timing)) {
      db.prepare('DELETE FROM marker_reactions WHERE id = ?').run(existing.id);
      active = false;
    } else if (existing) {
      db.prepare('UPDATE marker_reactions SET meta = ? WHERE id = ?').run(timing, existing.id);
      active = true;
      notifyTitle = `🙋 ${req.user.nickname} 举手想和你一起去「${marker.place_name}」`;
      notifyBody = `期望出发时间：${timing}`;
    } else {
      db.prepare(`INSERT INTO marker_reactions (marker_id, user_id, type, meta) VALUES (?, ?, 'join_wish', ?)`).run(
        markerId,
        req.user.id,
        timing
      );
      active = true;
      notifyTitle = `🙋 ${req.user.nickname} 举手想和你一起去「${marker.place_name}」`;
      notifyBody = `期望出发时间：${timing}`;
    }
  } else if (type === 'sticker') {
    const label = String(meta || '').trim().slice(0, 16);
    if (!label) return res.status(400).json({ error: '请选择贴纸标签' });
    const existing = db
      .prepare(`SELECT id FROM marker_reactions WHERE marker_id = ? AND user_id = ? AND type = 'sticker' AND meta = ?`)
      .get(markerId, req.user.id, label);
    if (existing) {
      db.prepare('DELETE FROM marker_reactions WHERE id = ?').run(existing.id);
      active = false;
    } else {
      db.prepare(`INSERT INTO marker_reactions (marker_id, user_id, type, meta) VALUES (?, ?, 'sticker', ?)`).run(
        markerId,
        req.user.id,
        label
      );
      active = true;
      notifyTitle = `💫 ${req.user.nickname} 给「${marker.place_name}」贴了「${label}」`;
      notifyBody = `来自「${world.name}」的即时星光回应`;
    }
  }

  if (active && notifyTitle) {
    const targets = new Set();
    if (marker.creator_id !== req.user.id) targets.add(marker.creator_id);
    if (world.owner_id !== req.user.id) targets.add(world.owner_id);
    for (const uid of targets) {
      createNotification({
        userId: uid,
        actorId: req.user.id,
        worldId: world.id,
        markerId,
        type: `reaction_${type}`,
        title: notifyTitle,
        body: notifyBody,
      });
    }
    if (targets.size > 0) {
      pushToUsers(Array.from(targets), {
        type: 'notification',
        worldId: world.id,
        markerId,
        title: notifyTitle,
      });
    }
  }

  const reactions = buildMarkerReactions(markerId, req.user.id);
  const { cityGlow } = getWorldMarkersWithGlow(world.id, req.user.id);
  res.json({ active, reactions, cityGlow });
});

// Toggle wishlist <-> visited, update note, or update marker visibility (creator only for visibility)
router.patch('/:markerId', (req, res) => {
  const markerId = Number(req.params.markerId);
  const marker = db.prepare('SELECT * FROM markers WHERE id = ?').get(markerId);
  if (!marker) return res.status(404).json({ error: '标记不存在' });
  if (!canViewMarker(marker, req.user.id)) {
    return res.status(403).json({ error: '无权访问该标记' });
  }

  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(marker.world_id);
  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed || !access.canEdit) {
    return res.status(403).json({ error: '无权修改该标记' });
  }

  const nextStatus =
    req.body?.status === 'visited' || req.body?.status === 'wishlist'
      ? req.body.status
      : marker.status;
  const nextNote = req.body?.note !== undefined ? String(req.body.note).trim().slice(0, 200) : marker.note;
  const nextVisitedAt =
    req.body?.visitedAt !== undefined
      ? String(req.body.visitedAt)
      : nextStatus === 'visited' && !marker.visited_at
        ? new Date().toISOString().slice(0, 10)
        : marker.visited_at;

  let nextVisibility = marker.visibility || 'public';
  let nextVisUserIds;
  if (req.body?.visibility !== undefined) {
    if (Number(marker.creator_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: '仅标记创建者可修改该标记的隐私权限' });
    }
    if (!MARKER_VISIBILITY_VALUES.includes(req.body.visibility)) {
      return res.status(400).json({ error: '无效的隐私权限选项' });
    }
    nextVisibility = req.body.visibility;
    const rawIds = Array.isArray(req.body?.visibilityUserIds)
      ? req.body.visibilityUserIds
          .map(Number)
          .filter((id) => Number.isInteger(id) && id > 0 && id !== Number(marker.creator_id))
      : [];
    if (nextVisibility === 'selected_friends' && rawIds.length === 0) {
      return res.status(400).json({ error: '设为「部分好友可见」时，请至少选择 1 位好友' });
    }
    if (nextVisibility === 'exclude_friends' && rawIds.length === 0) {
      return res.status(400).json({ error: '设为「不让谁看」时，请至少选择 1 位好友' });
    }
    const visMode =
      nextVisibility === 'selected_friends'
        ? 'allow'
        : nextVisibility === 'exclude_friends'
          ? 'exclude'
          : null;
    nextVisUserIds = setMarkerVisibilityUsers(markerId, visMode, rawIds, marker.creator_id);
  } else {
    const existingMode =
      nextVisibility === 'selected_friends'
        ? 'allow'
        : nextVisibility === 'exclude_friends'
          ? 'exclude'
          : null;
    nextVisUserIds = existingMode ? getMarkerVisibilityUserIds(markerId, existingMode) : [];
  }

  db.prepare(
    `UPDATE markers SET status = ?, note = ?, visited_at = ?, visibility = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`
  ).run(nextStatus, nextNote, nextVisitedAt, nextVisibility, markerId);

  res.json({
    ok: true,
    status: nextStatus,
    note: nextNote,
    visitedAt: nextVisitedAt,
    visibility: nextVisibility,
    visibilityUserIds: nextVisUserIds,
    visibilityTargetCount: nextVisUserIds.length,
  });
});

// Delete marker
router.delete('/:markerId', (req, res) => {
  const markerId = Number(req.params.markerId);
  const marker = db.prepare('SELECT * FROM markers WHERE id = ?').get(markerId);
  if (!marker) return res.status(404).json({ error: '标记不存在' });

  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(marker.world_id);
  const access = canAccessWorld(world, req.user.id);
  if (!access.allowed || !access.canEdit) {
    return res.status(403).json({ error: '无权删除该标记' });
  }

  db.prepare('DELETE FROM markers WHERE id = ?').run(markerId);
  res.json({ ok: true });
});

export default router;
