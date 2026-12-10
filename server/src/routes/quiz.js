import { Router } from 'express';
import {
  canAccessWorld,
  canPreviewCustomWorldWithCode,
  canViewMarker,
  createNotification,
  db,
} from '../db.js';
import { optionalAuthMiddleware } from '../auth.js';
import { pushToUsers } from '../ws.js';

const router = Router();
router.use(optionalAuthMiddleware);

function haversineKm(lng1, lat1, lng2, lat2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calcRoundScore(distanceKm, usedHint = false, scaleKm = 1200) {
  let raw = 1000;
  if (distanceKm > 10) {
    raw = Math.round(1000 * Math.exp(-distanceKm / scaleKm));
  }
  const penalty = usedHint ? 150 : 0;
  return Math.max(0, Math.min(1000, raw - penalty));
}

function getQuizRankTitle(score, maxScore) {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  if (ratio >= 0.9) return '🏆 灵魂 GPS · 读心级搭子';
  if (ratio >= 0.75) return '✨ 默契星旅人 · 懂你没商量';
  if (ratio >= 0.55) return '🧭 星空同频者 · 差一点就全中';
  if (ratio >= 0.35) return '🌌 迷路小流星 · 罚你一起去补课';
  return '🛸 外星来客 · 罚你重刷 TA 的足迹';
}

function canPlayWorldQuiz(world, viewerId, shareCode) {
  if (!world) return { allowed: false, reason: '世界不存在' };
  if (world.type === 'custom') {
    return canPreviewCustomWorldWithCode(world, viewerId, shareCode);
  }
  if (viewerId) {
    const access = canAccessWorld(world, viewerId);
    if (access.allowed) return { allowed: true };
    return { allowed: false, reason: access.reason || '无权挑战该世界' };
  }
  if (world.type === 'main') {
    const owner = db.prepare('SELECT main_world_privacy FROM users WHERE id = ?').get(world.owner_id);
    if ((owner?.main_world_privacy || 'friends') === 'public') {
      return { allowed: true };
    }
  }
  return { allowed: false, reason: '该世界未对访客开放挑战，请登录或通过分享码访问' };
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function redactLocationClue(text, marker) {
  if (!text) return '';
  const rawTokens = new Set();
  const candidates = [
    marker.province,
    marker.city,
    marker.town,
    marker.place_name,
    ...(String(marker.town || '').split(/[·\-/\s,，、]/)),
    ...(String(marker.place_name || '').split(/[·\-/\s,，、]/)),
  ];

  for (const item of candidates) {
    const clean = String(item || '').trim();
    if (clean.length >= 2) {
      rawTokens.add(clean);
      const stripped = clean.replace(
        /(省|市|区|县|镇|乡|村|街道|自治州|地区|自治区|白族|藏族|哈萨克|特别行政区|古城|景区)$/g,
        ''
      );
      if (stripped.length >= 2) rawTokens.add(stripped);
    }
  }

  // Sort longest first so compound names get masked before substrings
  const sortedTokens = Array.from(rawTokens).sort((a, b) => b.length - a.length);
  let masked = String(text);
  for (const tok of sortedTokens) {
    masked = masked.replace(new RegExp(escapeRegExp(tok), 'g'), '「██」');
  }
  return masked;
}

function getWorldLeaderboard(worldId) {
  const rows = db
    .prepare(
      `SELECT id, world_id, player_user_id, player_name, avatar_color, score, max_score,
              avg_distance_km, rounds_count, title, created_at
       FROM quiz_attempts
       WHERE world_id = ?
       ORDER BY score DESC, avg_distance_km ASC, created_at ASC
       LIMIT 20`
    )
    .all(worldId);

  return rows.map((r, idx) => ({
    id: r.id,
    rank: idx + 1,
    worldId: r.world_id,
    playerUserId: r.player_user_id || null,
    playerName: r.player_name,
    avatarColor: r.avatar_color,
    score: Number(r.score),
    maxScore: Number(r.max_score),
    avgDistanceKm: Number(r.avg_distance_km),
    roundsCount: Number(r.rounds_count),
    title: r.title,
    createdAt: r.created_at,
  }));
}

function getMarkerBestClue(marker) {
  const memRows = db
    .prepare(
      `SELECT m.content, m.images_json, m.tags_json, m.visit_date, u.nickname AS author_nickname
       FROM memories m
       JOIN users u ON u.id = m.author_id
       WHERE m.marker_id = ? AND m.parent_id IS NULL AND m.visibility = 'public'
       ORDER BY m.created_at DESC
       LIMIT 5`
    )
    .all(marker.id);

  let photoUrl = null;
  let quote = '';
  let authorNickname = '';
  let tags = [];
  let visitDate = marker.visited_at || '';

  for (const r of memRows) {
    if (!photoUrl) {
      try {
        const imgs = JSON.parse(r.images_json || '[]');
        if (Array.isArray(imgs) && imgs.length > 0) photoUrl = imgs[0];
      } catch {
        // ignore
      }
    }
    if (!quote && r.content) {
      quote = String(r.content).trim();
      authorNickname = r.author_nickname || '';
    }
    if (tags.length === 0) {
      try {
        const parsed = JSON.parse(r.tags_json || '[]');
        if (Array.isArray(parsed) && parsed.length > 0) tags = parsed.slice(0, 3);
      } catch {
        // ignore
      }
    }
    if (!visitDate && r.visit_date) {
      visitDate = r.visit_date;
    }
  }

  if (!quote) {
    quote = String(marker.note || '').trim();
  }
  if (!authorNickname) {
    const creator = db.prepare('SELECT nickname FROM users WHERE id = ?').get(marker.creator_id);
    authorNickname = creator?.nickname || '星旅人';
  }

  return { photoUrl, quote, authorNickname, tags, visitDate };
}

// Start / load a GeoGuessr challenge session for a world + leaderboard
router.get('/world/:worldId', (req, res) => {
  const worldId = Number(req.params.worldId);
  const shareCode = String(req.query.shareCode || '').trim();
  const requestedRounds = Math.min(8, Math.max(1, Number(req.query.rounds || 5)));

  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const access = canPlayWorldQuiz(world, req.user ? req.user.id : null, shareCode);
  if (!access.allowed) {
    return res.status(403).json({ error: access.reason });
  }

  const viewerId = req.user ? req.user.id : null;
  const allMarkers = db
    .prepare('SELECT * FROM markers WHERE world_id = ? ORDER BY created_at DESC')
    .all(worldId)
    .filter((m) => canViewMarker(m, viewerId));

  if (allMarkers.length < 2) {
    return res.status(400).json({ error: '该世界至少需要 2 个标记地点才能开启地理挑战' });
  }

  // Enrich with clues, prioritize visited + photo/quote richness, then shuffle lightly
  const enriched = allMarkers.map((m) => {
    const clue = getMarkerBestClue(m);
    const richness =
      (m.status === 'visited' ? 4 : 1) +
      (clue.photoUrl ? 4 : 0) +
      (clue.quote.length >= 8 ? 2 : 0) +
      Math.random() * 2.5;
    return { marker: m, clue, richness };
  });

  enriched.sort((a, b) => b.richness - a.richness);
  const picked = enriched.slice(0, Math.min(requestedRounds, enriched.length));
  // Shuffle picked order for replayability
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }

  const questions = picked.map(({ marker, clue }, index) => {
    const redactedQuote =
      redactLocationClue(clue.quote, marker) ||
      `这是一处留在${marker.status === 'visited' ? '旅途回忆' : '愿望清单'}里的神秘星空坐标，凭直觉在地图上扎下你的坐标吧！`;

    const monthHint = clue.visitDate ? clue.visitDate.slice(0, 7) : '';
    const regionHint = marker.province
      ? `位于「${marker.province}」一带`
      : '位于世界星空版图内';

    return {
      roundIndex: index,
      markerId: marker.id,
      status: marker.status,
      photoUrl: clue.photoUrl,
      redactedQuote,
      authorNickname: clue.authorNickname,
      tags: clue.tags,
      monthHint,
      hintText: regionHint,
      hasTownDetail: Boolean(marker.town),
    };
  });

  const leaderboard = getWorldLeaderboard(worldId);
  res.json({
    worldId,
    worldName: world.name,
    totalRounds: questions.length,
    maxScore: questions.length * 1000,
    questions,
    leaderboard,
  });
});

// Fetch leaderboard only
router.get('/world/:worldId/leaderboard', (req, res) => {
  const worldId = Number(req.params.worldId);
  const shareCode = String(req.query.shareCode || '').trim();
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const access = canPlayWorldQuiz(world, req.user ? req.user.id : null, shareCode);
  if (!access.allowed) {
    return res.status(403).json({ error: access.reason });
  }
  res.json({ leaderboard: getWorldLeaderboard(worldId) });
});

// Check a single round guess immediately and reveal the real coordinate & quote
router.post('/world/:worldId/check', (req, res) => {
  const worldId = Number(req.params.worldId);
  const shareCode = String(req.body?.shareCode || req.query.shareCode || '').trim();
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const access = canPlayWorldQuiz(world, req.user ? req.user.id : null, shareCode);
  if (!access.allowed) {
    return res.status(403).json({ error: access.reason });
  }

  const { markerId, guessLng, guessLat, usedHint } = req.body || {};
  if (!markerId || guessLng === undefined || guessLat === undefined) {
    return res.status(400).json({ error: '缺少猜测坐标参数' });
  }

  const marker = db
    .prepare('SELECT * FROM markers WHERE id = ? AND world_id = ?')
    .get(Number(markerId), worldId);
  if (!marker) {
    return res.status(404).json({ error: '题目坐标不存在' });
  }

  const distanceKm = Number(
    haversineKm(Number(guessLng), Number(guessLat), Number(marker.lng), Number(marker.lat)).toFixed(1)
  );
  const score = calcRoundScore(distanceKm, Boolean(usedHint));
  const clue = getMarkerBestClue(marker);

  res.json({
    markerId: marker.id,
    distanceKm,
    score,
    usedHint: Boolean(usedHint),
    answer: {
      lng: Number(marker.lng),
      lat: Number(marker.lat),
      province: marker.province,
      city: marker.city,
      town: marker.town || '',
      placeName: marker.place_name,
      quote: clue.quote,
      photoUrl: clue.photoUrl,
      authorNickname: clue.authorNickname,
    },
  });
});

// Submit completed game attempt to persistent leaderboard
router.post('/world/:worldId/submit', (req, res) => {
  const worldId = Number(req.params.worldId);
  const shareCode = String(req.body?.shareCode || '').trim();
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const access = canPlayWorldQuiz(world, req.user ? req.user.id : null, shareCode);
  if (!access.allowed) {
    return res.status(403).json({ error: access.reason });
  }

  const guesses = Array.isArray(req.body?.guesses) ? req.body.guesses : [];
  if (guesses.length === 0) {
    return res.status(400).json({ error: '缺少答题记录' });
  }

  const cleanPlayerName = String(
    req.user?.nickname || req.body?.playerName || '神秘星旅人'
  )
    .trim()
    .slice(0, 18) || '神秘星旅人';

  const avatarPalette = [
    'linear-gradient(135deg,#38bdf8,#6366f1)',
    'linear-gradient(135deg,#f59e0b,#ec4899)',
    'linear-gradient(135deg,#34d399,#0ea5e9)',
    'linear-gradient(135deg,#a78bfa,#f472b6)',
  ];
  const avatarColor =
    req.user?.avatar_color ||
    String(req.body?.avatarColor || '') ||
    avatarPalette[Math.floor(Math.random() * avatarPalette.length)];

  let totalScore = 0;
  let totalDist = 0;
  const details = [];
  const seenMarkerIds = new Set();

  for (const g of guesses.slice(0, 10)) {
    const mid = Number(g.markerId);
    if (!mid || seenMarkerIds.has(mid)) continue;
    seenMarkerIds.add(mid);
    const marker = db
      .prepare('SELECT * FROM markers WHERE id = ? AND world_id = ?')
      .get(mid, worldId);
    if (!marker) continue;

    const dKm = Number(
      haversineKm(Number(g.guessLng), Number(g.guessLat), Number(marker.lng), Number(marker.lat)).toFixed(1)
    );
    const pts = calcRoundScore(dKm, Boolean(g.usedHint));
    totalScore += pts;
    totalDist += dKm;
    details.push({
      markerId: mid,
      placeName: marker.place_name,
      distanceKm: dKm,
      score: pts,
      usedHint: Boolean(g.usedHint),
    });
  }

  if (details.length === 0) {
    return res.status(400).json({ error: '没有有效的答题记录' });
  }

  const maxScore = details.length * 1000;
  const avgDistanceKm = Number((totalDist / details.length).toFixed(1));
  const title = getQuizRankTitle(totalScore, maxScore);

  const inserted = db
    .prepare(
      `INSERT INTO quiz_attempts
       (world_id, player_user_id, player_name, avatar_color, score, max_score, avg_distance_km, rounds_count, title, details_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      worldId,
      req.user ? req.user.id : null,
      cleanPlayerName,
      avatarColor,
      totalScore,
      maxScore,
      avgDistanceKm,
      details.length,
      title,
      JSON.stringify(details)
    );

  const attemptId = Number(inserted.lastInsertRowid);

  // Compute exact rank among all attempts in this world
  const betterCount = Number(
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM quiz_attempts
         WHERE world_id = ?
           AND (score > ? OR (score = ? AND avg_distance_km < ?))`
      )
      .get(worldId, totalScore, totalScore, avgDistanceKm)?.c || 0
  );
  const totalPlayers = Number(
    db.prepare('SELECT COUNT(*) AS c FROM quiz_attempts WHERE world_id = ?').get(worldId)?.c || 1
  );
  const rank = betterCount + 1;

  // Notify world owner when someone else finishes their quiz
  if (world.owner_id && (!req.user || Number(world.owner_id) !== Number(req.user.id))) {
    const notifTitle = `🎯 ${cleanPlayerName} 挑战了《${world.name}》地理测验，拿下 ${totalScore}/${maxScore} 分！`;
    const notifBody = `平均误差 ${avgDistanceKm} km · 获评「${title}」（当前第 ${rank} 名）`;
    createNotification({
      userId: world.owner_id,
      actorId: req.user ? req.user.id : null,
      worldId,
      type: 'quiz_completed',
      title: notifTitle,
      body: notifBody,
    });
    pushToUsers([world.owner_id], { type: 'notification', worldId, title: notifTitle });
  }

  const leaderboard = getWorldLeaderboard(worldId);
  res.status(201).json({
    attempt: {
      id: attemptId,
      rank,
      totalPlayers,
      worldId,
      playerUserId: req.user ? req.user.id : null,
      playerName: cleanPlayerName,
      avatarColor,
      score: totalScore,
      maxScore,
      avgDistanceKm,
      roundsCount: details.length,
      title,
      details,
    },
    leaderboard,
  });
});

export default router;
