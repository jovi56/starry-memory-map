import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';

import { initDb } from './db.js';
import { seedDemoData } from './seed.js';
import { initWebSocket } from './ws.js';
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
seedDemoData();

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '8mb' }));

// Static uploaded memory images
const uploadsDir = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR, 'uploads')
    : path.resolve(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// API routes
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'starry-memory-map', time: new Date().toISOString() });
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
