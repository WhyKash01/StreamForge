# run.ps1
# Centralized script to start all StreamForge services via Docker Compose
# Usage:
#   .\run.ps1          -> Starts all containers
#   .\run.ps1 -Build   -> Rebuilds images and starts all containers
#   .\run.ps1 -Stop    -> Stops all containers (or run .\stop.ps1)

param (
    [switch]$Build,
    [switch]$Stop
)

$ErrorActionPreference = "Stop"

if ($Stop) {
    Write-Host "Stopping all StreamForge containers..." -ForegroundColor Yellow
    docker compose down
    Write-Host "All StreamForge containers stopped. (Data volumes preserved.)" -ForegroundColor Green
    exit 0
}

Write-Host "Starting StreamForge Docker stack..." -ForegroundColor Cyan

if ($Build) {
    docker compose up -d --build
} else {
    docker compose up -d
}

if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to start Docker Compose services. Is Docker Desktop running?" -ForegroundColor Red
    exit 1
}

Write-Host "Restarting Nginx to ensure fresh upstream container DNS..." -ForegroundColor Gray
docker compose restart nginx | Out-Null

Write-Host ""
docker compose ps

Write-Host ""
Write-Host "=================================================" -ForegroundColor Cyan
Write-Host "StreamForge is up and running!" -ForegroundColor Green
Write-Host "  Web App (Nginx)    : http://localhost" -ForegroundColor White
Write-Host "  MinIO Console      : http://localhost:9001 (minioadmin / minioadmin)" -ForegroundColor Yellow
Write-Host "  RabbitMQ UI        : http://localhost:15672 (guest / guest)" -ForegroundColor Yellow
Write-Host "  OBS RTMP Ingest    : rtmp://localhost:1935/live" -ForegroundColor Magenta
Write-Host "  Stop all servers   : .\stop.ps1  (or .\run.ps1 -Stop)" -ForegroundColor Gray
Write-Host "=================================================" -ForegroundColor Cyan
