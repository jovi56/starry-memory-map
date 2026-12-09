param(
  [Parameter(Mandatory = $true)]
  [string]$RepoUrl
)

$ErrorActionPreference = "Stop"
$projectDir = Split-Path -Parent $PSScriptRoot
Set-Location $projectDir

if (-not (Test-Path ".git")) {
  git init -b main
}

if (-not (git config user.name)) {
  git config user.name "StarryMapOwner"
}
if (-not (git config user.email)) {
  git config user.email "starry-map@users.noreply.github.com"
}

git add -A
$status = git status --porcelain
if ($status) {
  git commit -m "chore: update starry memory map for free cloud deployment"
}

$existingOrigin = git remote get-url origin 2>$null
if ($LASTEXITCODE -eq 0 -and $existingOrigin) {
  git remote set-url origin $RepoUrl
} else {
  git remote add origin $RepoUrl
}

git branch -M main
git push -u origin main

Write-Host ""
Write-Host "Push succeeded! Open https://dashboard.render.com/blueprint to deploy on Render Free." -ForegroundColor Green
