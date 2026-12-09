# 星屿记忆地图 · 公网 H5 部署指南

本项目为 **单端口全栈架构**（Node.js 24 内置 SQLite + Express + WebSocket + Vite H5 静态资源），所有分享链接、海报二维码与实时 WebSocket 会自动适配当前访问的 HTTPS 域名。

---

## 方式一（推荐）：0 元永久免费云端部署 · Render Free（免信用卡）

本项目已配置好真正的 **0 元免费版** `render.yaml` 与 `Dockerfile`（已移除付费磁盘依赖，无需绑定信用卡）：

1. **创建空 GitHub 仓库**：打开 https://github.com/new ，新建一个仓库（例如 `starry-memory-map`，不要勾选 README），复制仓库 HTTPS 地址（如 `https://github.com/你的用户名/starry-memory-map.git`）。
2. **一键推送代码**：在项目目录运行：
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\push-to-github.ps1 -RepoUrl "https://github.com/你的用户名/starry-memory-map.git"
   ```
3. **Render 0 元一键上线**：
   - 打开 https://dashboard.render.com/blueprint ，使用 GitHub 登录；
   - 选择刚推送的 `starry-memory-map` 仓库，点击 **Apply**；
   - 等待约 3～5 分钟自动构建完成，即可拿到永久固定的公网 HTTPS 微信 H5 链接（如 `https://starry-memory-map.onrender.com`），电脑关机后也能长期访问！

> **免费版小提示**：Render Free 闲置 15 分钟会自动休眠（下次打开约等 20～40 秒冷启动唤醒），且服务重启或重新部署时会重置容器内 SQLite 数据。

---

## 方式二：本机 1 分钟获取临时公网 HTTPS 链接（适合微信测试/朋友尝鲜）

直接运行内置脚本：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-public-h5.ps1
```

- 优先使用 **Cloudflare Quick Tunnel**（`https://xxxx.trycloudflare.com`），微信内置浏览器无拦截、原生支持 HTTPS 与 WSS 实时消息。
- 无需注册账号，拿到 `https://...` 链接后直接发到微信或生成海报二维码即可扫码体验。
- 注意：关闭本机或隧道窗口后链接会失效；如需 24 小时永久在线，请使用下方云端部署。

---

## 方式二：24 小时永久公网部署（推荐 Docker / Render / Fly.io / Zeabur / 云服务器）

### A. 云服务器 / 宝塔 / Docker 一键运行（最稳定，国内微信访问最快）

```bash
docker build -t starry-memory-map .
docker run -d --name starry-map \
  -p 3001:3001 \
  -v $(pwd)/starry-data:/data \
  -e JWT_SECRET="请替换为随机长密钥" \
  --restart unless-stopped \
  starry-memory-map
```

随后在 Nginx / Caddy 中反代到 `127.0.0.1:3001` 并配置 HTTPS 证书（需开启 WebSocket 升级头 `Upgrade` / `Connection`）。

### B. Render 一键 Blueprint 部署

1. 将本项目推送到 GitHub 仓库。
2. 在 [Render](https://render.com) 选择 **New -> Blueprint**，选中仓库（自动识别根目录 `render.yaml` 与 `Dockerfile`）。
3. 部署完成后即可获得永久 `https://*.onrender.com` 公网 H5 链接，SQLite 数据与上传照片持久化保存在 `/data`。

### C. Fly.io 部署（支持香港节点 `hkg`，国内延迟低）

```bash
fly launch --copy-config --no-deploy
fly volumes create starry_data --region hkg --size 1
fly secrets set JWT_SECRET="请替换为随机长密钥"
fly deploy
```

---

## 环境变量说明

| 变量名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `PORT` | `3001` | HTTP & WebSocket 监听端口 |
| `HOST` | `0.0.0.0` | 监听网卡地址 |
| `DATA_DIR` | `./server/data` | SQLite 数据库与默认上传目录（云端容器设为 `/data`） |
| `UPLOADS_DIR` | `<DATA_DIR>/uploads` | 回忆图片上传保存目录 |
| `JWT_SECRET` | 内置开发值 | 生产环境强烈建议自定义为 32 位以上随机字符串 |
| `AMAP_KEY` | 空（可选） | 高德 Web 服务 Key，配置后可进一步增强商铺/村委级 POI 搜索 |
