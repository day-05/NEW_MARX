param([string]$Proyecto = 'yulisaspa-integracion')

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$archivo = Join-Path $raiz '.env.demo'
if (-not (Test-Path -LiteralPath $archivo -PathType Leaf)) {
    throw 'Ejecuta scripts/configurar-demo.ps1 antes de preparar los permisos.'
}

Push-Location -LiteralPath $raiz
try {
    $compose = @('compose', '-p', $Proyecto, '--env-file', $archivo)
    $contenedor = docker @compose ps -q sql
    if ($LASTEXITCODE -ne 0 -or -not $contenedor) { throw 'Inicia primero el SQL aislado y carga la base de demostración.' }
    $nombre = docker ps --filter "id=$contenedor" --filter "label=com.docker.compose.project=$Proyecto" --format '{{.Names}}'
    if ($nombre -ne "$Proyecto-sql-1") { throw 'El contenedor SQL encontrado no pertenece al proyecto indicado.' }

    $contenido = [IO.File]::ReadAllText($archivo)
    $claves = @{}
    $lineas = [System.Collections.Generic.List[string]]::new()
    foreach ($servicio in @('AUTH', 'CATALOG', 'LEGACY')) {
        $clave = "DEMO_DB_${servicio}_PASSWORD"
        $campo = [regex]::Match($contenido, "(?m)^${clave}=([^\r\n]+)")
        if ($campo.Success) {
            $claves[$servicio] = $campo.Groups[1].Value
            if ($claves[$servicio] -notmatch '^Aa9[A-Za-z0-9]{64}$') { throw "Formato inesperado para $clave." }
        } else {
            $claves[$servicio] = 'Aa9' + [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
            $lineas.Add("$clave=$($claves[$servicio])")
        }
    }
    if ($lineas.Count) {
        [IO.File]::AppendAllText($archivo, [Environment]::NewLine + ($lineas -join [Environment]::NewLine) + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
    }

    docker @compose cp database/migrations/001_usuarios_por_servicio.sql sql:/tmp/yulisa-permisos.sql
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo copiar la migración al contenedor aislado.' }
    docker @compose exec -T -e "DEMO_AUTH=$($claves.AUTH)" -e "DEMO_CATALOG=$($claves.CATALOG)" -e "DEMO_LEGACY=$($claves.LEGACY)" sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -d YulisaSpaDB -f 65001 -i /tmp/yulisa-permisos.sql -v SvcAuthPassword=$DEMO_AUTH SvcCatalogPassword=$DEMO_CATALOG SvcLegacyPassword=$DEMO_LEGACY'
    if ($LASTEXITCODE -ne 0) { throw 'No se pudieron configurar los usuarios de SQL demo.' }
    Write-Output 'Usuarios independientes de Auth, Catalog y backend preparados en Docker.'
}
finally {
    Pop-Location
}
