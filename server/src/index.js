import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';

import { initDb } from './db.js';
import { seedDemoData } from './seed.js';
import { initWebSocket } from './ws.js';
import {
  flushAndCloseCloudPersistence,
  getCloudPersistenceStatus,
  getUploadFromCloud,
  isCloudPersistenceEnabled,
  scheduleCloudDbSync,
  syncDbToCloudNow,
} from './cloudPersistence.js';
import authRoutes from './routes/auth.js';
import worldRoutes from './routes/worlds.js';
import markerRoutes from './routes/markers.js';
import memoryRoutes from './routes/memories.js';
import friendRoutes from './routes/friends.js';
import messageRoutes from './routes/messages.js';
import shareRoutes from './routes/share.js';
import quizRoutes from './routes/quiz.js';
import funRoutes from './routes/fun.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);

initDb();
const seedResult = seedDemoData();
if (
  isCloudPersistenceEnabled() &&
  (!getCloudPersistenceStatus().restoredFromCloud ||
    (seedResult?.expandedCount || 0) > 0 ||
    (seedResult?.plazaSeedCount || 0) > 0)
) {
  await syncDbToCloudNow();
}

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '8mb' }));

// Auto-sync SQLite snapshot to cloud PostgreSQL after every successful mutating API request
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    res.on('finish', () => {
      if (res.statusCode < 400 && !req.path.startsWith('/memories/upload')) {
        scheduleCloudDbSync();
      }
    });
  }
  next();
});

// Static uploaded memory images (local disk cache + transparent cloud DB fallback)
const uploadsDir = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR, 'uploads')
    : path.resolve(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir, { maxAge: '365d', immutable: true }));
app.get('/uploads/:filename', async (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return res.status(400).json({ error: '非法文件名' });
  }
  if (!isCloudPersistenceEnabled()) {
    return res.status(404).json({ error: '图片不存在' });
  }
  try {
    const file = await getUploadFromCloud(filename);
    if (!file) return res.status(404).json({ error: '图片不存在' });
    fs.promises.writeFile(path.join(uploadsDir, filename), file.data).catch(() => {});
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(file.data);
  } catch (err) {
    console.error('[Uploads] Cloud fallback failed:', err.message);
    return res.status(502).json({ error: '图片加载失败，请稍后重试' });
  }
});

// API routes
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'starry-memory-map',
    persistence: getCloudPersistenceStatus(),
    time: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/worlds', worldRoutes);
app.use('/api/markers', markerRoutes);
app.use('/api/memories', memoryRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/share', shareRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/fun', funRoutes);

// Serve built frontend in production (single-server H5 deployment)
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const server = http.createServer(app);
initWebSocket(server);

const HOST = process.env.HOST || '0.0.0.0';
server.listen(PORT, HOST, () => {
  console.log(`[星屿记忆地图 API] listening on http://localhost:${PORT} (host=${HOST})`);
});

let shuttingDown = false;
async function handleShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[星屿记忆地图 API] Received ${signal}, flushing cloud persistence...`);
  await flushAndCloseCloudPersistence();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));
