# deploy/db/migrate.ps1
# Ejecuta las migraciones embebidas de Laravel for Rust (`database/migrations/*.rs`)
# usando el rol exclusivo `paomar_migrator` y reafirma restricciones append-only para `paomar_app`.
# Uso:
#   .\deploy\db\migrate.ps1
#   .\deploy\db\migrate.ps1 -DatabaseUrl "postgres://paomar_migrator:...@localhost:5432/paomar_erp"

param(
    [string]$DatabaseUrl = "",
    [string]$BinaryPath = ""
)

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$BackendDir = Join-Path $RepoRoot "backend-rust"

# Resolver URL: parametro > MIGRATOR_DATABASE_URL_FILE > MIGRATOR_DATABASE_URL > .env
if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
    if ($env:MIGRATOR_DATABASE_URL_FILE -and (Test-Path $env:MIGRATOR_DATABASE_URL_FILE)) {
        $DatabaseUrl = (Get-Content -Raw $env:MIGRATOR_DATABASE_URL_FILE).Trim()
    } elseif ($env:MIGRATOR_DATABASE_URL) {
        $DatabaseUrl = $env:MIGRATOR_DATABASE_URL.Trim()
    } else {
        $envFile = Join-Path $RepoRoot ".env"
        if (Test-Path $envFile) {
            $line = Get-Content $envFile | Where-Object { $_ -match '^MIGRATOR_DATABASE_URL=' } | Select-Object -First 1
            if ($line) {
                $DatabaseUrl = ($line -replace '^MIGRATOR_DATABASE_URL=', '').Trim()
            }
        }
    }
}

if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
    throw "Define MIGRATOR_DATABASE_URL, pasa -DatabaseUrl o configuralo en .env"
}

Write-Host "==> Ejecutando migraciones de Laravel for Rust (database/migrations)..."
$prevDbUrl = $env:DATABASE_URL
$prevDbUrlFile = $env:DATABASE_URL_FILE
try {
    $env:DATABASE_URL = $DatabaseUrl
    $env:DATABASE_URL_FILE = ""

    if (-not [string]::IsNullOrWhiteSpace($BinaryPath) -and (Test-Path $BinaryPath)) {
        & $BinaryPath migrate --force
    } else {
        Push-Location $BackendDir
        try {
            $releaseBin = Join-Path $BackendDir "target\release\paomar-backend.exe"
            if (Test-Path $releaseBin) {
                & $releaseBin migrate --force
            } else {
                cargo run -- migrate --force
            }
        } finally {
            Pop-Location
        }
    }

    if ($LASTEXITCODE -ne 0) {
        throw "Error ejecutando migraciones de Laravel for Rust (exit $LASTEXITCODE)"
    }
} finally {
    $env:DATABASE_URL = $prevDbUrl
    $env:DATABASE_URL_FILE = $prevDbUrlFile
}

# Reafirmar permisos append-only para paomar_app si psql esta disponible
$psqlCmd = Get-Command psql -ErrorAction SilentlyContinue
$PsqlExe = if ($psqlCmd) { $psqlCmd.Source } else {
    $pgDirs = Get-ChildItem "C:\Program Files\PostgreSQL" -Directory -ErrorAction SilentlyContinue |
        Sort-Object { [int]($_.Name -replace '\D', '0') } -Descending
    $found = $null
    foreach ($dir in $pgDirs) {
        $candidate = Join-Path $dir.FullName "bin\psql.exe"
        if (Test-Path $candidate) { $found = $candidate; break }
    }
    $found
}

if ($PsqlExe) {
    Write-Host "==> Reafirmando restricciones append-only para paomar_app (si existe)..."
    $revokeSql = @"
DO `$`$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'paomar_app') THEN
        IF to_regclass('public.audit_logs') IS NOT NULL THEN
            REVOKE UPDATE, DELETE ON TABLE public.audit_logs FROM paomar_app;
        END IF;
        IF to_regclass('public.inventory_movements') IS NOT NULL THEN
            REVOKE UPDATE, DELETE ON TABLE public.inventory_movements FROM paomar_app;
        END IF;
        IF to_regclass('public.cash_movements') IS NOT NULL THEN
            REVOKE UPDATE, DELETE ON TABLE public.cash_movements FROM paomar_app;
        END IF;
    END IF;
END
`$`$;
"@
    $revokeSql | & $PsqlExe $DatabaseUrl -v ON_ERROR_STOP=1 -q | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "Error reafirmando restricciones append-only con psql (exit $LASTEXITCODE)"
    }
}

Write-Host "==> Migracion completada."
