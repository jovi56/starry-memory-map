import {
  canAccessWorld,
  canViewMarker,
  db,
  getCustomWorldAllowedUserIds,
  getMarkerVisibilityUserIds,
  resolveUserMarkerStyle,
} from '../db.js';
import { sanitizeUser } from '../auth.js';

export function enrichWorld(world, viewerId = null) {
  const owner = db.prepare('SELECT * FROM users WHERE id = ?').get(world.owner_id);
  const members = db
    .prepare(
      `SELECT u.id, u.uid, u.nickname, u.avatar_color, wm.role
       FROM world_members wm JOIN users u ON u.id = wm.user_id
       WHERE wm.world_id = ?
       ORDER BY CASE WHEN wm.role = 'owner' THEN 0 ELSE 1 END, wm.joined_at ASC`
    )
    .all(world.id)
    .map((m) => ({
      id: m.id,
      uid: m.uid,
      nickname: m.nickname,
      avatarColor: m.avatar_color,
      role: m.role,
    }));

  const rawMarkers = db
    .prepare(`SELECT id, creator_id, status, city, visibility FROM markers WHERE world_id = ?`)
    .all(world.id);
  const visibleMarkers = rawMarkers.filter((m) => canViewMarker(m, viewerId));
  let visitedCount = 0;
  let wishlistCount = 0;
  const litCitySet = new Set();
  for (const m of visibleMarkers) {
    if (m.status === 'visited') {
      visitedCount += 1;
      if (m.city) litCitySet.add(m.city);
    } else if (m.status === 'wishlist') {
      wishlistCount += 1;
    }
  }
  const counts = {
    visitedCount,
    wishlistCount,
    litCities: litCitySet.size,
  };

  const access = viewerId ? canAccessWorld(world, viewerId) : { allowed: false, canEdit: false };
  const isCustom = world.type === 'custom';
  const privacy = isCustom ? world.privacy || 'public' : owner?.main_world_privacy || 'friends';
  const allowedIds = isCustom ? getCustomWorldAllowedUserIds(world.id) : [];
  const isOwner = viewerId !== null && Number(viewerId) === Number(world.owner_id);

  return {
    id: world.id,
    code: world.code,
    type: world.type,
    name: world.name,
    description: world.description || '',
    coverTheme: world.cover_theme || 'nebula-blue',
    template: world.template || 'default',
    privacy,
    allowedCount: allowedIds.length,
    ...(isOwner && isCustom ? { allowedUserIds: allowedIds } : {}),
    ownerId: world.owner_id,
    owner: owner ? sanitizeUser(owner) : null,
    memberCount: members.length,
    members,
    visitedCount: Number(counts?.visitedCount || 0),
    wishlistCount: Number(counts?.wishlistCount || 0),
    litCities: Number(counts?.litCities || 0),
    canEdit: Boolean(access.canEdit),
    createdAt: world.created_at,
  };
}

export function buildMarkerReactions(markerId, viewerId = null) {
  const rows = db
    .prepare(
      `SELECT r.type, r.meta, r.user_id, u.nickname, u.avatar_color
       FROM marker_reactions r
       JOIN users u ON u.id = r.user_id
       WHERE r.marker_id = ?
       ORDER BY r.created_at ASC`
    )
    .all(markerId);

  const beenHereUsers = [];
  let beenHereByMe = false;
  const joinWishUsers = [];
  let joinWishByMe = false;
  let myJoinTiming = '';
  const stickerMap = new Map();

  for (const r of rows) {
    const isMe = viewerId !== null && Number(r.user_id) === Number(viewerId);
    if (r.type === 'been_here') {
      beenHereUsers.push({
        id: r.user_id,
        nickname: r.nickname,
        avatarColor: r.avatar_color,
      });
      if (isMe) beenHereByMe = true;
    } else if (r.type === 'join_wish') {
      joinWishUsers.push({
        id: r.user_id,
        nickname: r.nickname,
        avatarColor: r.avatar_color,
        timing: r.meta || '随时出发',
      });
      if (isMe) {
        joinWishByMe = true;
        myJoinTiming = r.meta || '随时出发';
      }
    } else if (r.type === 'sticker') {
      const label = r.meta || '';
      if (!label) continue;
      if (!stickerMap.has(label)) {
        stickerMap.set(label, { label, count: 0, reactedByMe: false });
      }
      const entry = stickerMap.get(label);
      entry.count += 1;
      if (isMe) entry.reactedByMe = true;
    }
  }

  return {
    beenHereCount: beenHereUsers.length,
    beenHereByMe,
    beenHereUsers: beenHereUsers.slice(0, 12),
    joinWishCount: joinWishUsers.length,
    joinWishByMe,
    myJoinTiming,
    joinWishUsers: joinWishUsers.slice(0, 12),
    stickers: Array.from(stickerMap.values()).sort((a, b) => b.count - a.count),
  };
}

export function getWorldMarkersWithGlow(worldId, viewerId = null) {
  const rows = db
    .prepare(
      `SELECT m.*,
              u.uid AS creator_uid,
              u.nickname AS creator_nickname,
              u.avatar_color AS creator_avatar_color,
              u.avatar_url AS creator_avatar_url,
              u.marker_icon AS creator_marker_icon,
              u.marker_color AS creator_marker_color,
              (SELECT COUNT(*) FROM memories mem WHERE mem.marker_id = m.id AND mem.parent_id IS NULL) AS memory_count
       FROM markers m
       JOIN users u ON u.id = m.creator_id
       WHERE m.world_id = ?
       ORDER BY m.created_at DESC`
    )
    .all(worldId)
    .filter((r) => canViewMarker(r, viewerId));

  // Pull first public uploaded photo & highlight memory quote per marker (for posters & star-trail replay)
  const coverMap = new Map();
  const quoteMap = new Map();
  const memRows = db
    .prepare(
      `SELECT mem.marker_id, mem.content, mem.images_json, u.nickname AS author_nickname
       FROM memories mem
       JOIN users u ON u.id = mem.author_id
       WHERE mem.world_id = ? AND mem.parent_id IS NULL AND mem.visibility = 'public'
       ORDER BY mem.created_at DESC`
    )
    .all(worldId);
  for (const mr of memRows) {
    if (!quoteMap.has(mr.marker_id) && mr.content && mr.content.trim()) {
      quoteMap.set(mr.marker_id, {
        text: mr.content.trim().slice(0, 100),
        author: mr.author_nickname || '',
      });
    }
    if (!coverMap.has(mr.marker_id) && mr.images_json && mr.images_json !== '[]') {
      try {
        const arr = JSON.parse(mr.images_json || '[]');
        if (Array.isArray(arr) && arr.length > 0 && typeof arr[0] === 'string') {
          coverMap.set(mr.marker_id, arr[0]);
        }
      } catch {
        // ignore
      }
    }
  }

  const markers = rows.map((r) => {
    const reactions = buildMarkerReactions(r.id, viewerId);
    const quote = quoteMap.get(r.id);
    const style = resolveUserMarkerStyle({
      id: r.creator_id,
      uid: r.creator_uid,
      marker_icon: r.creator_marker_icon,
      marker_color: r.creator_marker_color,
    });
    const vis = r.visibility || 'public';
    const isCreator = viewerId !== null && Number(r.creator_id) === Number(viewerId);
    const visMode = vis === 'selected_friends' ? 'allow' : vis === 'exclude_friends' ? 'exclude' : null;
    const visUserIds = isCreator && visMode ? getMarkerVisibilityUserIds(r.id, visMode) : [];
    return {
      id: r.id,
      worldId: r.world_id,
      creatorId: r.creator_id,
      creator: {
        id: r.creator_id,
        uid: r.creator_uid,
        nickname: r.creator_nickname,
        avatarColor: r.creator_avatar_color,
        avatarUrl: r.creator_avatar_url || '',
        markerIcon: style.markerIcon,
        markerColor: style.markerColor,
      },
      province: r.province,
      city: r.city,
      town: r.town || '',
      placeName: r.place_name,
      lng: r.lng,
      lat: r.lat,
      status: r.status,
      visibility: vis,
      ...(isCreator ? { visibilityUserIds: visUserIds } : {}),
      visibilityTargetCount: visMode ? getMarkerVisibilityUserIds(r.id, visMode).length : 0,
      visitedAt: r.visited_at || '',
      note: r.note || '',
      memoryCount: Number(r.memory_count || 0),
      coverImage: coverMap.get(r.id) || null,
      highlightQuote: quote?.text || r.note || '',
      highlightAuthor: quote?.author || r.creator_nickname || '',
      reactions,
      createdAt: r.created_at,
    };
  });

  // Compute city brightness stats ('visited' markers + 'been_here' co-lighters!)
  const cityMap = new Map();
  for (const m of markers) {
    if (m.status !== 'visited') continue;
    if (!cityMap.has(m.city)) {
      cityMap.set(m.city, {
        city: m.city,
        province: m.province,
        lngSum: 0,
        latSum: 0,
        spotCount: 0,
        userIds: new Set(),
        markerIds: [],
      });
    }
    const entry = cityMap.get(m.city);
    entry.lngSum += m.lng;
    entry.latSum += m.lat;
    entry.spotCount += 1;
    entry.userIds.add(m.creatorId);
    for (const u of m.reactions.beenHereUsers) {
      entry.userIds.add(u.id);
    }
    entry.markerIds.push(m.id);
  }

  const cityGlow = Array.from(cityMap.values()).map((c) => {
    const peopleCount = c.userIds.size;
    const rawScore = c.spotCount + (peopleCount - 1) * 1.5;
    const brightness = Math.min(5, Math.max(1, Math.round(rawScore)));
    return {
      city: c.city,
      province: c.province,
      lng: c.lngSum / c.spotCount,
      lat: c.latSum / c.spotCount,
      spotCount: c.spotCount,
      peopleCount,
      brightness,
      markerIds: c.markerIds,
    };
  });

  return { markers, cityGlow };
}
