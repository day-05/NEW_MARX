$ErrorActionPreference = 'Stop'
$env:WEB_PORT = '3090'
$base = 'http://127.0.0.1:3090'
$compose = @('compose','-p','yulisaspa-integracion','--env-file','.env.demo','--profile','completo')
$cont = docker @compose ps -q sql
if (-not $cont -or (docker ps --filter "id=$cont" --filter 'label=com.docker.compose.project=yulisaspa-integracion' --format '{{.Names}}') -ne 'yulisaspa-integracion-sql-1') { throw 'Se requiere la instancia SQL aislada.' }
if ((Invoke-RestMethod "$base/api/configuracion").descripcion_hero -ne 'Entorno de desarrollo') { throw 'El portal debe corresponder a la demostración.' }

function Estado([string]$Ruta) {
    curl.exe -s -o NUL -w '%{http_code}' --max-time 8 "$base$Ruta"
}
function Esperar([string]$Ruta, [Diagnostics.Stopwatch]$Reloj) {
    do {
        if ((Estado $Ruta) -eq '200') { return [Math]::Round($Reloj.Elapsed.TotalSeconds, 2) }
        Start-Sleep -Milliseconds 250
    } while ($Reloj.Elapsed.TotalSeconds -lt 45)
    throw "El servicio no se recuperó por $Ruta."
}
$validar = @'
const assert = require("node:assert/strict");
const esperado = require("./.qa-local/auditoria-cita.json");
(async () => {
    const base = "http://127.0.0.1:3090/api";
    const r = await fetch(base + "/usuarios/login", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: (process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"), password: (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD) }) });
    assert.equal(r.status, 200);
    const { token } = await r.json();
    const bitacora = await fetch(`${base}/citas/${esperado.idCita}/auditoria`, { headers: { Authorization: "Bearer " + token } });
    assert.equal(bitacora.status, 200);
    assert.deepEqual((await bitacora.json()).datos, esperado.eventos);
})().catch(error => { console.error(error.message); process.exitCode = 1; });
'@
$validar | node --env-file=.env.qa -
if ($LASTEXITCODE -ne 0) { throw 'No se encontró la bitácora inicial. Ejecuta portal-cliente.cjs --auditoria.' }
$cantidad = (Invoke-RestMethod "$base/api/servicios").datos.Count

docker @compose stop lia | Out-Null
try {
    $liaCaida = Estado '/api/lia/health'
    $catalogoCaida = Estado '/api/servicios'
    if ($liaCaida -ne '503' -or $catalogoCaida -ne '200') { throw "Se esperaba LIA 503 y catalogo 200. Obtenidos $liaCaida y $catalogoCaida." }
} finally {
    $reloj = [Diagnostics.Stopwatch]::StartNew()
    docker @compose --progress quiet start lia | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar LÍA.' }
}
$lia = Esperar '/api/lia/health' $reloj
$reloj = [Diagnostics.Stopwatch]::StartNew()
docker @compose restart sql | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'No se pudo reiniciar SQL demo.' }
$sql = Esperar '/api/servicios' $reloj
$reloj = [Diagnostics.Stopwatch]::StartNew()
docker @compose restart backend | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'No se pudo reiniciar Express demo.' }
$backend = Esperar '/api/configuracion' $reloj
$validar | node --env-file=.env.qa -
if ($LASTEXITCODE -ne 0 -or (Invoke-RestMethod "$base/api/servicios").datos.Count -ne $cantidad) { throw 'La auditoría o el catálogo cambiaron.' }

$muestra = [ordered]@{ entorno='Compose local, sin carga'; lia_detenida_http=[int]$liaCaida;
    catalogo_durante_caida_lia_http=[int]$catalogoCaida; segundos_lia=$lia; segundos_sql_hasta_catalogo=$sql;
    segundos_express_hasta_api=$backend; servicios_conservados=$cantidad; bitacora_identica=$true; volumen_eliminado=$false }
$json = $muestra | ConvertTo-Json
[IO.File]::WriteAllText((Join-Path (Get-Location) '.qa-local/recuperacion-cierre.json'), $json + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
$json
