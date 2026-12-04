$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$openssl = (Get-Command openssl -ErrorAction SilentlyContinue).Source
if (-not $openssl) { $openssl = 'C:\Program Files\Git\usr\bin\openssl.exe' }
if (-not (Test-Path -LiteralPath $openssl -PathType Leaf)) { throw 'Se requiere el OpenSSL de Git para Windows o del PATH.' }
$publico = '.qa-local/tls'
$privado = '.qa-local/tls-private'
New-Item -ItemType Directory -Force $publico,$privado | Out-Null
$todas = @("$privado/ca.key", "$publico/ca.pem", "$publico/server.key", "$publico/server.pem")
$creadas = @($todas | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf })
if ($creadas.Count -and $creadas.Count -ne $todas.Count) { throw 'El conjunto de certificados locales está incompleto.' }
function Ejecutar-Tls([string[]]$Argumentos) {
    & $openssl @Argumentos
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar el TLS local.' }
}
if (-not $creadas.Count) {
    Ejecutar-Tls @('genrsa','-out',"$privado/ca.key",'3072')
    Ejecutar-Tls @('req','-x509','-new','-key',"$privado/ca.key",'-sha256','-days','90','-out',"$publico/ca.pem",
        '-subj','/CN=YulisaSpa Demo CA','-addext','basicConstraints=critical,CA:TRUE','-addext','keyUsage=critical,keyCertSign,cRLSign')
    Ejecutar-Tls @('genrsa','-out',"$publico/server.key",'2048')
    Ejecutar-Tls @('req','-new','-key',"$publico/server.key",'-out',"$privado/server.csr",'-subj','/CN=localhost')
    @('basicConstraints=critical,CA:FALSE','keyUsage=critical,digitalSignature,keyEncipherment','extendedKeyUsage=serverAuth',
       'subjectAltName=DNS:localhost,IP:127.0.0.1') | Set-Content -LiteralPath "$privado/server.ext" -Encoding ASCII
    Ejecutar-Tls @('x509','-req','-in',"$privado/server.csr",'-CA',"$publico/ca.pem",'-CAkey',"$privado/ca.key",
        '-CAserial',"$privado/ca.srl",'-CAcreateserial','-days','30','-sha256','-extfile',"$privado/server.ext",'-out',"$publico/server.pem")
}
Ejecutar-Tls @('verify','-CAfile',"$publico/ca.pem",'-verify_ip','127.0.0.1',"$publico/server.pem")
$env:WEB_PORT = '3090'
docker compose -p yulisaspa-integracion --env-file .env.demo -f compose.yaml -f compose.tls.yaml --profile completo up -d --no-deps --build --wait --wait-timeout 65 frontend
if ($LASTEXITCODE -ne 0) { throw 'Nginx no inició el HTTPS local.' }
