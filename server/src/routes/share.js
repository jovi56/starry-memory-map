import { Router } from 'express';
import { canAccessWorld, canPreviewCustomWorldWithCode, db } from '../db.js';
import { optionalAuthMiddleware, sanitizeUser } from '../auth.js';
import { enrichWorld, getWorldMarkersWithGlow } from '../services/worldSerializer.js';

const router = Router();
router.use(optionalAuthMiddleware);

// Zero-login guest preview & deep-link resolver (?world=CODE or ?uid=UID & optional ?marker=ID)
router.get('/preview', (req, res) => {
  const worldCode = String(req.query.world || '').trim();
  const uid = String(req.query.uid || '').trim();
  const focusMarkerId = req.query.marker ? Number(req.query.marker) : null;
  const viewerId = req.user ? req.user.id : null;

  if (!worldCode && !uid) {
    return res.status(400).json({ error: '缺少分享参数 world 或 uid' });
  }

  if (worldCode) {
    const world = db
      .prepare(`SELECT * FROM worlds WHERE code = ? AND type = 'custom'`)
      .get(worldCode);
    if (!world) {
      return res.status(404).json({ error: '该自定义世界不存在或已失效' });
    }
    const previewAccess = canPreviewCustomWorldWithCode(world, viewerId, worldCode);
    if (!previewAccess.allowed) {
      const ownerRow = db.prepare('SELECT * FROM users WHERE id = ?').get(world.owner_id);
      const counts = db
        .prepare(
          `SELECT
            COUNT(CASE WHEN status = 'visited' THEN 1 END) AS visitedCount,
            COUNT(CASE WHEN status = 'wishlist' THEN 1 END) AS wishlistCount,
            COUNT(DISTINCT CASE WHEN status = 'visited' THEN city END) AS litCities
           FROM markers WHERE world_id = ?`
        )
        .get(world.id);
      return res.json({
        locked: true,
        isGuestPreview: !viewerId,
        privacy: world.privacy || 'public',
        reason: previewAccess.reason || '该自定义世界暂未对你开放',
        owner: ownerRow ? sanitizeUser(ownerRow) : null,
        worldSummary: {
          id: world.id,
          name: world.name,
          visitedCount: Number(counts?.visitedCount || 0),
          wishlistCount: Number(counts?.wishlistCount || 0),
          litCities: Number(counts?.litCities || 0),
        },
      });
    }
    const enriched = enrichWorld(world, viewerId);
    const { markers, cityGlow } = getWorldMarkersWithGlow(world.id, viewerId);
    return res.json({
      locked: false,
      isGuestPreview: !viewerId,
      world: enriched,
      markers,
      cityGlow,
      canEdit: Boolean(enriched.canEdit),
      focusMarkerId,
    });
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE uid = ?').get(uid);
  if (!targetUser) {
    return res.status(404).json({ error: '未找到该 UID 对应的用户' });
  }
  const world = db
    .prepare(`SELECT * FROM worlds WHERE owner_id = ? AND type = 'main'`)
    .get(targetUser.id);
  if (!world) {
    return res.status(404).json({ error: '对方尚未初始化主世界' });
  }

  const privacy = targetUser.main_world_privacy || 'friends';
  const access = viewerId
    ? canAccessWorld(world, viewerId)
    : {
        allowed: privacy === 'public',
        reason:
          privacy === 'private'
            ? `${targetUser.nickname} 的主世界已设为仅自己可见`
            : privacy === 'mutual_friends'
              ? `${targetUser.nickname} 的主世界设为仅共同好友可见，登录后互加好友并拥有共同好友即可解锁`
              : `${targetUser.nickname} 的主世界设为仅好友可见，1 秒轻加入并加好友即可解锁完整地图`,
      };
  const allowed = Boolean(access.allowed);

  if (!allowed) {
    const counts = db
      .prepare(
        `SELECT
          COUNT(CASE WHEN status = 'visited' THEN 1 END) AS visitedCount,
          COUNT(CASE WHEN status = 'wishlist' THEN 1 END) AS wishlistCount,
          COUNT(DISTINCT CASE WHEN status = 'visited' THEN city END) AS litCities
         FROM markers WHERE world_id = ?`
      )
      .get(world.id);
    return res.json({
      locked: true,
      isGuestPreview: !viewerId,
      privacy,
      reason: access.reason,
      owner: sanitizeUser(targetUser),
      worldSummary: {
        id: world.id,
        name: world.name,
        visitedCount: Number(counts?.visitedCount || 0),
        wishlistCount: Number(counts?.wishlistCount || 0),
        litCities: Number(counts?.litCities || 0),
      },
    });
  }

  const enriched = enrichWorld(world, viewerId);
  const { markers, cityGlow } = getWorldMarkersWithGlow(world.id, viewerId);
  return res.json({
    locked: false,
    isGuestPreview: !viewerId,
    world: enriched,
    markers,
    cityGlow,
    canEdit: Boolean(enriched.canEdit),
    focusMarkerId,
  });
});

export default router;
