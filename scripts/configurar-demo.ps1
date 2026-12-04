$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$envSql = Join-Path $raiz '.env.demo'
$envExpress = Join-Path $raiz 'backend/.env.demo'

if ((Test-Path -LiteralPath $envSql) -or (Test-Path -LiteralPath $envExpress)) {
    if ((Test-Path -LiteralPath $envSql) -and (Test-Path -LiteralPath $envExpress)) {
        Write-Output 'Los dos archivos locales de demostración ya existen.'
        return
    }
    throw 'Existe solo uno de los archivos .env.demo. Recupera su pareja antes de continuar.'
}

$claveSql = 'Aa9!' + [guid]::NewGuid().ToString('N')
$claveLia = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$claveJwt = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$utf8 = [Text.UTF8Encoding]::new($false)

[IO.File]::WriteAllLines($envSql, @(
    "MSSQL_SA_PASSWORD=$claveSql"
    "LIA_INTERNAL_TOKEN=$claveLia"
), $utf8)
[IO.File]::WriteAllLines($envExpress, @(
    'DB_SERVER=127.0.0.1'
    'DB_PORT=14330'
    'DB_DATABASE=YulisaSpaDB'
    'DB_USER=sa'
    "DB_PASSWORD=$claveSql"
    "JWT_SECRET=$claveJwt"
    "LIA_INTERNAL_TOKEN=$claveLia"
    'HOST=127.0.0.1'
    'PORT=3000'
    'LIA_URL=http://127.0.0.1:8001'
    'DOTENV_CONFIG_QUIET=true'
    'YULISA_DATA_DIR=.demo-data'
), $utf8)
Write-Output 'Configuración local de demostración creada.'
