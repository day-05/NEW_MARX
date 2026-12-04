# Demostración de los dominios extraídos

La demostración utiliza la base SQL Server aislada. Para una instalación nueva, sigue el orden del [README](../README.md). En un entorno de demostración ya inicializado, prepara los dos usuarios y actualiza Compose. Conserva ambos archivos de entorno locales y el volumen existente.

Para poblar la agenda del equipo, ejecuta el [seed ficticio compartido](../README.md#datos-ficticios-compartidos-opcional-también-para-instalaciones-existentes) tras cargar el catálogo. Añade 24 clientes `example.test` y 24 citas `PENDIENTE` sin pagos; no publica ni modifica cuentas del equipo. En la agenda administrativa se ven las próximas fechas a partir del día de la carga. El seed es repetible y no reescribe citas existentes.

El [segundo seed de operaciones simuladas](../README.md#datos-ficticios-compartidos-opcional-también-para-instalaciones-existentes) añade pagos pendientes a la pantalla de pagos, citas confirmadas y atendidas a la agenda, boletas `DEMO-CITA-` y pedidos de tienda `D-` con pagos y boletas `BD-` ilustrativos. Ningún pago fue cobrado ni se generó voucher real; no contar estos importes como ingresos. Se mantienen sin cambios las 24 solicitudes pendientes originales.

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

## Cierre académico del 4 de diciembre de 2026

La extracción de Agenda y Clientes quedó verificada por gateway, permisos SQL, portal autorizado, concurrencia, pagos y auditoría. La entrega amplía las evidencias de c5a556d y conserva 44 capturas reales, once huellas de archivos ejecutados y la matriz detallada de los 18 requisitos. Los modelos V3 se conservaron. El cierre técnico de la demo está completado con los cumplimientos parciales y límites descritos en la matriz. La recepción comercial requiere una validación posterior.

Consulta el informe de cierre en docs/qa/cierre-definitivo.md y la guía en docs/GUIA_DEMOSTRACION.md. Las muestras anteriores conservan su fecha y alcance. La latencia de 106 ms en p95 y los tiempos de recuperación corresponden al bloque de actualización, con pruebas locales sin carga concurrente.
## Estado revalidado en esta computadora — 4 de diciembre de 2026

La rama oficial ya estaba en `9f37595`, sin commits remotos posteriores al iniciar. Se conservó Compose con nueve servicios y el HTTPS local; **no** reaplicar migraciones sobre el volumen existente. Verificados 9/9 saludables, HTTP 3090, HTTPS 3443 y SQL 14330; los puertos 3001–3004 y 8001 siguen internos. Pasaron ocho rutas, permisos Agenda/Clientes/backend, portal, reserva, laboratorio y tienda. `addbf15` estabilizó la prueba de bolsa y se publicó. Resultados QA nuevos en `.qa-local/`, no en Git.
