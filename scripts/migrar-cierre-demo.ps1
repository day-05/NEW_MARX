param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('003_acceso_clientes_demo','004_auditoria_citas_demo')]
    [string]$Migracion
)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $raiz
$compose = @('compose','-p','yulisaspa-integracion','--env-file','.env.demo')
$contenedor = docker @compose ps -q sql
if ($LASTEXITCODE -ne 0 -or -not $contenedor -or
    (docker ps --filter "id=$contenedor" --filter 'label=com.docker.compose.project=yulisaspa-integracion' --format '{{.Names}}') -ne 'yulisaspa-integracion-sql-1') {
    throw 'Se requiere el contenedor SQL de la integración.'
}
$carpeta = Join-Path $raiz '.qa-local/respaldos'
New-Item -ItemType Directory -Path $carpeta -Force | Out-Null
$nombre = "YulisaSpaDB_pre_${Migracion}_$([DateTime]::UtcNow.ToString('yyyyMMdd_HHmmss_fff')).bak"
$rutaContenedor = "/var/opt/mssql/data/$nombre"
$preparacion = @"
SET NOCOUNT ON;
IF DB_NAME() <> N'YulisaSpaDB' OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email='clienta@example.test' AND dni='00000002')
    THROW 51000, 'Base aislada requerida', 1;
SELECT DB_NAME() AS base_verificada;
BACKUP DATABASE [YulisaSpaDB] TO DISK=N'$rutaContenedor' WITH COPY_ONLY, CHECKSUM;
RESTORE VERIFYONLY FROM DISK=N'$rutaContenedor' WITH CHECKSUM;
"@
$preparacion | docker @compose exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -d YulisaSpaDB -i /dev/stdin'
if ($LASTEXITCODE -ne 0) { throw 'Falló la verificación de la base o el respaldo.' }
$destino = Join-Path $carpeta $nombre
docker @compose cp "sql:$rutaContenedor" $destino
if ($LASTEXITCODE -ne 0 -or (Get-Item -LiteralPath $destino).Length -eq 0) { throw 'No se conservó el respaldo local.' }
$suma = Get-FileHash -LiteralPath $destino -Algorithm SHA256
Write-Output "Respaldo verificado: $nombre · SHA-256 $($suma.Hash)"
docker @compose cp "database/migrations/$Migracion.sql" sql:/tmp/migracion-cierre.sql
if ($LASTEXITCODE -ne 0) { throw 'No se pudo copiar la migración al SQL aislado.' }
docker @compose exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /tmp/migracion-cierre.sql'
if ($LASTEXITCODE -ne 0) { throw 'La migración falló.' }
