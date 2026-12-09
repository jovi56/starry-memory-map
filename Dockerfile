# Stage 1: Build React + Vite H5 frontend
FROM node:24-slim AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund
COPY client/ ./
RUN npm run build

# Stage 2: Production single-port Node 24 + SQLite + WebSocket server
FROM node:24-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
ENV HOST=0.0.0.0
ENV DATA_DIR=/data

COPY server/package*.json ./server/
RUN cd server && (npm ci --omit=dev --no-audit --no-fund || npm install --omit=dev --no-audit --no-fund)

COPY server/ ./server/
COPY --from=client-builder /app/client/dist ./client/dist

# Writable by both root (Render/Docker) and non-root UID 1000 (Hugging Face Spaces)
RUN mkdir -p /data/uploads && chmod -R 777 /data

EXPOSE 3001
CMD ["node", "server/src/index.js"]
