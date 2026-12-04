# Demostración de los dominios extraídos

La demostración utiliza la base SQL Server aislada. Para una instalación nueva, sigue el orden del [README](../README.md). En un entorno de demostración ya inicializado, prepara los dos usuarios y actualiza Compose. Conserva ambos archivos de entorno locales y el volumen existente.

```powershell
$env:WEB_PORT = '3090'
& .\scripts\preparar-permisos-demo.ps1 -Dominio clientes
& .\scripts\preparar-permisos-demo.ps1 -Dominio agenda
docker compose -p yulisaspa-integracion --env-file .env.demo --profile completo up -d --build --wait --wait-timeout 180
docker compose -p yulisaspa-integracion --env-file .env.demo ps
```

Si la demo ya usa HTTPS con CA local, incluye `-f compose.yaml -f compose.tls.yaml` al ejecutar Compose para conservar el puerto 3443.

1. Abre `http://127.0.0.1:3090/index.html` y pide a LÍA reservar manicure clásica el 10 de enero de 2030 a las 11:00. Después consulta las 13:30. El primer turno de la base demo se cruza y el segundo lleva al formulario. LÍA consulta Agenda mediante el gateway.
2. Abre `http://127.0.0.1:3090/admin-citas.html` con el usuario de administración demo. Abre el historial de auditoría en el detalle de una cita. El equipo entrega el código de `/mis-citas.html` tras la verificación presencial. El contacto y el código se validan en Clientes. La consulta, reprogramación y cancelación autenticadas se ejecutan en Agenda.
3. Abre `http://127.0.0.1:3090/lia-lab.html` como administración. Pide combinar cabello y uñas con S/ 85 y 90 minutos. El modelo y los algoritmos son los mismos que antes de la extracción.

Para reproducir los recorridos con sus propios datos ficticios:

```powershell
$env:YULISA_QA_URL = 'http://127.0.0.1:3090'
$env:YULISA_QA_DIR = '.qa-local'
$env:YULISA_QA_DOCKER = '1'
node tests/integration/dominios-extraidos.cjs
node --env-file=backend/.env.demo --env-file=.env.qa tests/integration/portal-cliente.cjs --auditoria
node --env-file=backend/.env.demo --env-file=.env.qa tests/e2e/reserva-browser.cjs --auditoria
```

Las pruebas de escritura usan citas identificadas como QA. Las pruebas retiran esos registros y conservan su bitácora. [Enrutamiento comprobado](evidencias-ia/servicios-clientes-agenda.json) · [Arquitectura y puertos](arquitectura/README.md)

## Actualización local del 4 de diciembre de 2026

Se recuperaron 18 commits desde d33b513 hasta 45d85aa en feature/finalizacion-yulisaspa. La instalación nueva y autorizada usa yulisaspa-integracion, HTTP 3090, HTTPS 3443 y SQL 14330. Los nueve contenedores quedaron saludables. Se comprobaron Agenda y Clientes por gateway, permisos SQL, 24 controles de reservas y pagos, portal y auditoría, reserva hasta boleta en Chrome, laboratorio a dos anchos y 20 consultas de latencia con p95 de 106 ms. Pasaron 21 pruebas Python y 16 Node. Los modelos se conservaron.

La recuperación de LÍA, SQL y Express conservó los 54 servicios y la bitácora. Las mediciones son locales y sin carga. El estado académico conserva las limitaciones documentadas de cifrado en reposo, comunicación interna y disponibilidad. El cierre integral del prompt continúa pendiente de consolidar las capturas definitivas y ampliar el detalle de cada fila de trazabilidad.

El informe verificable está en docs/qa/actualizacion-2026-12-04.md y la guía de exposición en docs/GUIA_DEMOSTRACION.md. Para continuar, consolida las capturas reales de .qa-local/actualizacion-2026-12-04 tras revisarlas para evitar datos privados y completa la matriz de trazabilidad con archivo, endpoint, caso, resultado y evidencia por requisito. Consulta git log -1 para identificar el commit de esta actualización.
