# deploy/db/migrate.ps1
# Ejecuta todas las migraciones SQL pendientes en orden, de forma transaccional e idempotente (Windows).
# Uso:
#   .\deploy\db\migrate.ps1
#   .\deploy\db\migrate.ps1 -DatabaseUrl "postgres://paomar_migrator:...@localhost:5432/paomar_erp"

param(
    [string]$DatabaseUrl = "",
    [string]$MigrationsDir = ""
)

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
if ([string]::IsNullOrWhiteSpace($MigrationsDir)) {
    $MigrationsDir = Join-Path $RepoRoot "backend-rust\migrations"
}

# Localizar psql.exe (en PATH o en C:\Program Files\PostgreSQL\*\bin)
$psqlCmd = Get-Command psql -ErrorAction SilentlyContinue
if ($psqlCmd) {
    $PsqlExe = $psqlCmd.Source
} else {
    $pgDirs = Get-ChildItem "C:\Program Files\PostgreSQL" -Directory -ErrorAction SilentlyContinue |
        Sort-Object { [int]($_.Name -replace '\D', '0') } -Descending
    $PsqlExe = $null
    foreach ($dir in $pgDirs) {
        $candidate = Join-Path $dir.FullName "bin\psql.exe"
        if (Test-Path $candidate) {
            $PsqlExe = $candidate
            break
        }
    }
    if (-not $PsqlExe) {
        throw "No se encontro 'psql.exe'. Instala PostgreSQL client o agregalo al PATH."
    }
}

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

if (-not (Test-Path $MigrationsDir)) {
    throw "No se encontro la carpeta de migraciones: $MigrationsDir"
}

function Invoke-Psql {
    param(
        [string[]]$ArgsList,
        [string]$StdIn = $null
    )
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        if ($null -ne $StdIn) {
            $output = $StdIn | & $PsqlExe $DatabaseUrl -v ON_ERROR_STOP=1 @ArgsList 2>&1
        } else {
            $output = & $PsqlExe $DatabaseUrl -v ON_ERROR_STOP=1 @ArgsList 2>&1
        }
        $exitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prevPref
    }
    if ($exitCode -ne 0) {
        throw "Error ejecutando psql (exit $exitCode):`n$($output -join "`n")"
    }
    return $output
}

Write-Host "==> Validando conexion a PostgreSQL..."
$connInfo = Invoke-Psql -ArgsList @("-qtAc", "SELECT 'Conectado como ' || current_user || ' en ' || current_database() || ' (' || current_setting('server_version') || ')';")
Write-Host "    $($connInfo -join '')"

Write-Host "==> Asegurando tabla de control schema_migrations..."
$createTrackSql = @"
CREATE TABLE IF NOT EXISTS schema_migrations (
    version     VARCHAR(255) PRIMARY KEY,
    checksum    VARCHAR(64) NOT NULL,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
"@
Invoke-Psql -ArgsList @("-q") -StdIn $createTrackSql | Out-Null

$files = Get-ChildItem -Path $MigrationsDir -Filter "*.sql" -File | Sort-Object Name
if ($files.Count -eq 0) {
    Write-Host "No se encontraron archivos .sql en $MigrationsDir"
    exit 0
}

$applied = 0
$skipped = 0

foreach ($file in $files) {
    $version = $file.Name
    $checksum = (Get-FileHash -Path $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()

    $existingRaw = Invoke-Psql -ArgsList @("-qtA", "-v", "ver=$version") -StdIn "SELECT checksum FROM schema_migrations WHERE version = :'ver';"
    $existing = (($existingRaw | ForEach-Object { "$_" }) -join "").Trim()

    if (-not [string]::IsNullOrEmpty($existing)) {
        if ($existing -ne $checksum) {
            throw "La migracion '$version' ya fue aplicada pero su checksum cambio (BD=$existing, archivo=$checksum)."
        }
        Write-Host "  [SKIP]  $version"
        $skipped++
        continue
    }

    Write-Host "  [APPLY] $version"
    $posixPath = $file.FullName -replace '\\', '/'
    $txSql = @"
BEGIN;
\i '$posixPath'
INSERT INTO schema_migrations (version, checksum) VALUES (:'ver', :'chk');
COMMIT;
"@
    Invoke-Psql -ArgsList @("-q", "-v", "ver=$version", "-v", "chk=$checksum") -StdIn $txSql | Out-Null
    $applied++
}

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
    END IF;
END
`$`$;
"@
Invoke-Psql -ArgsList @("-q") -StdIn $revokeSql | Out-Null

Write-Host "==> Migracion completada: $applied aplicadas, $skipped omitidas."
