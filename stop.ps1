# stop.ps1
# Gracefully stops all StreamForge Docker containers while preserving database, Redis, and MinIO volumes.
# Usage: .\stop.ps1

$ErrorActionPreference = "Stop"

Write-Host "Stopping all StreamForge containers..." -ForegroundColor Yellow
docker compose down

if ($LASTEXITCODE -eq 0) {
    Write-Host "All StreamForge containers stopped. (Data volumes preserved.)" -ForegroundColor Green
} else {
    Write-Host "Failed to stop containers. Is Docker Desktop running?" -ForegroundColor Red
    exit 1
}
