# 星屿记忆地图 — 一键启动本地服务 + 公网 HTTPS H5 链接（Windows PowerShell）
param(
  [int]$Port = 3001
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "[1/3] 检查前端构建产物..." -ForegroundColor Cyan
if (-not (Test-Path "$Root\client\dist\index.html")) {
  Push-Location "$Root\client"
  npm.cmd run build
  Pop-Location
}

Write-Host "[2/3] 确保本地服务监听端口 $Port ..." -ForegroundColor Cyan
$listening = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if (-not $listening) {
  $env:PORT = "$Port"
  Start-Process -FilePath "node" -ArgumentList "server/src/index.js" -WorkingDirectory $Root -WindowStyle Minimized
  Start-Sleep -Seconds 2
}

Write-Host "[3/3] 正在建立公网 HTTPS 隧道..." -ForegroundColor Green
$cloudflared = Get-Command cloudflared -ErrorAction SilentlyContinue
if (-not $cloudflared -and (Test-Path "$Root\tools\cloudflared.exe")) {
  $cloudflared = Get-Item "$Root\tools\cloudflared.exe"
}

if ($cloudflared) {
  Write-Host "使用 Cloudflare Quick Tunnel（微信内可直接打开，支持 WebSocket 实时聊天）" -ForegroundColor Yellow
  & $cloudflared.FullName tunnel --url "http://127.0.0.1:$Port" --no-autoupdate
} else {
  Write-Host "未检测到 cloudflared，回退使用 SSH localhost.run 隧道..." -ForegroundColor Yellow
  ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R "80:127.0.0.1:$Port" nokey@localhost.run
}
