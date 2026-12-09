import { WebSocketServer } from 'ws';
import { verifyToken } from './auth.js';

const clientsByUserId = new Map();

export function initWebSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const token = url.searchParams.get('token');
    const payload = token ? verifyToken(token) : null;
    if (!payload) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const userId = Number(payload.id);
    if (!clientsByUserId.has(userId)) {
      clientsByUserId.set(userId, new Set());
    }
    clientsByUserId.get(userId).add(ws);

    ws.send(JSON.stringify({ type: 'connected', userId }));

    ws.on('close', () => {
      const set = clientsByUserId.get(userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) clientsByUserId.delete(userId);
      }
    });
  });

  return wss;
}

export function pushToUsers(userIds, payload) {
  const data = JSON.stringify(payload);
  for (const uid of new Set(userIds.map(Number))) {
    const set = clientsByUserId.get(uid);
    if (!set) continue;
    for (const ws of set) {
      if (ws.readyState === 1) {
        ws.send(data);
      }
    }
  }
}
