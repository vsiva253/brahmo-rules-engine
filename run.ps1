# ============================================================
# BRAHMO Rules Engine — one-command setup + run (Windows)
#
#   .\run.ps1            # set up (if needed) and start backend + frontend
#   .\run.ps1 setup      # set up only
#   .\run.ps1 backend    # backend only  (http://localhost:8000)
#   .\run.ps1 frontend   # frontend only (http://localhost:3000)
#
# If scripts are blocked:  Set-ExecutionPolicy -Scope Process Bypass
# ============================================================
param([string]$cmd = "all")

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

$BackendPort = if ($env:BACKEND_PORT) { $env:BACKEND_PORT } else { "8000" }
$FrontendPort = if ($env:FRONTEND_PORT) { $env:FRONTEND_PORT } else { "3000" }

function Setup-Backend {
  if (-not (Test-Path venv)) { Write-Host "→ creating venv" -ForegroundColor Cyan; python -m venv venv }
  & .\venv\Scripts\Activate.ps1
  python -c "import fastapi, uvicorn, supabase" 2>$null
  if ($LASTEXITCODE -ne 0 -or $env:FORCE_INSTALL -eq "1") {
    Write-Host "→ installing backend dependencies" -ForegroundColor Cyan
    pip install -q --upgrade pip
    pip install -q -r backend/requirements.txt
  }
  Write-Host "→ generating data/seed.json" -ForegroundColor Cyan
  Push-Location backend; python build_seed_json.py | Out-Null; Pop-Location
  Write-Host "✓ backend ready" -ForegroundColor Green
}

function Setup-Frontend {
  if (-not (Test-Path frontend/node_modules)) {
    Write-Host "→ installing frontend dependencies (first run)" -ForegroundColor Cyan
    Push-Location frontend; npm install; Pop-Location
  }
  Write-Host "✓ frontend ready" -ForegroundColor Green
}

function Run-Backend {
  & .\venv\Scripts\Activate.ps1
  if (Test-Path .env) { Get-Content .env | ForEach-Object {
    if ($_ -match "^\s*([^#][^=]*)=(.*)$") { [Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim()) } } }
  Push-Location backend
  uvicorn main:app --reload --port $BackendPort
}

function Run-Frontend { Push-Location frontend; npm run dev -- --port $FrontendPort }

function Run-Both {
  $b = Start-Process powershell -PassThru -ArgumentList "-NoExit","-Command","cd '$Root'; .\run.ps1 backend"
  $f = Start-Process powershell -PassThru -ArgumentList "-NoExit","-Command","cd '$Root'; .\run.ps1 frontend"
  Write-Host "Backend : http://localhost:$BackendPort" -ForegroundColor Green
  Write-Host "Frontend: http://localhost:$FrontendPort" -ForegroundColor Green
  Write-Host "Two windows opened. Close them to stop." -ForegroundColor Green
}

switch ($cmd) {
  "setup"    { Setup-Backend; Setup-Frontend }
  "backend"  { Setup-Backend; Run-Backend }
  "frontend" { Setup-Frontend; Run-Frontend }
  "all"      { Setup-Backend; Setup-Frontend; Run-Both }
  default    { Write-Host "Unknown command: $cmd" -ForegroundColor Red }
}
