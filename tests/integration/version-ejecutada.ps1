$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
$compose = @('compose', '-p', 'yulisaspa-integracion', '--env-file', '.env.demo')
$files = @(
    @('frontend', 'frontend/public/index.html', '/usr/share/nginx/html/index.html'),
    @('frontend', 'frontend/public/js/lia.js', '/usr/share/nginx/html/js/lia.js'),
    @('frontend', 'frontend/public/js/lia-lab.js', '/usr/share/nginx/html/js/lia-lab.js'),
    @('gateway', 'gateway/src/rutas.js', '/app/src/rutas.js'),
    @('agenda-service', 'backend/src/repositories/citas.repository.js', '/app/backend/src/repositories/citas.repository.js'),
    @('clientes-service', 'backend/src/routes/portal-cliente.routes.js', '/app/backend/src/routes/portal-cliente.routes.js'),
    @('auth-service', 'services/auth-service/src/utils/auth.js', '/app/src/utils/auth.js'),
    @('catalog-service', 'services/catalog-service/src/repositories/servicios.repository.js', '/app/src/repositories/servicios.repository.js'),
    @('backend', 'backend/src/app.js', '/app/backend/src/app.js'),
    @('lia', 'lia-service/agente.py', '/app/lia-service/agente.py'),
    @('lia', 'lia-service/modelo.joblib', '/app/lia-service/modelo.joblib')
)
$results = foreach ($file in $files) {
    $localHash = (Get-FileHash -LiteralPath $file[1] -Algorithm SHA256).Hash.ToLowerInvariant()
    $containerHash = docker @compose exec -T $file[0] sha256sum $file[2]
    if ($LASTEXITCODE -ne 0 -or $containerHash.Split(' ')[0] -ne $localHash) { throw "Versión distinta en $($file[1])" }
    [ordered]@{ servicio = $file[0]; archivo = $file[1]; sha256 = $localHash; coincide = $true }
}
$directory = '.qa-local/cierre-definitivo'
New-Item -ItemType Directory -Force $directory | Out-Null
docker @compose cp database/scripts/verificar-dominios-demo.sql sql:/tmp/verificar-dominios.sql
if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar la consulta de permisos' }
$permissions = docker @compose exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -d YulisaSpaDB -i /tmp/verificar-dominios.sql'
if ($LASTEXITCODE -ne 0) { throw 'Permisos SQL incompatibles' }
[IO.File]::WriteAllLines((Join-Path (Get-Location) "$directory/permisos-sql.txt"), @($permissions | ForEach-Object { $_.TrimEnd() }), [Text.UTF8Encoding]::new($false))
Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:3090/js/lia.js' -OutFile "$directory/lia-servida.js"
if ((Get-FileHash "$directory/lia-servida.js").Hash -ne (Get-FileHash frontend/public/js/lia.js).Hash) { throw 'JavaScript HTTP distinto' }
$health = docker @compose ps --format json | ForEach-Object { $_ | ConvertFrom-Json } | Select-Object Service,Health,State
if (@($health).Count -ne 9 -or @($health | Where-Object { $_.Health -ne 'healthy' }).Count) { throw 'Se requieren nueve contenedores saludables' }
$report = [ordered]@{ fecha_utc = [DateTime]::UtcNow.ToString('o'); revision = (git rev-parse HEAD); archivos = @($results); javascript_http_identico = $true; permisos_sql_por_dominio = $true; contenedores = @($health) }
$json = $report | ConvertTo-Json -Depth 6
[IO.File]::WriteAllText((Join-Path (Get-Location) "$directory/version-ejecutada.json"), $json, [Text.UTF8Encoding]::new($false))
Write-Output '11 huellas, JavaScript HTTP y nueve contenedores comprobados.'
