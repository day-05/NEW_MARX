# Demostración local

## Preparación

Inicia Docker Desktop. Para una instalación nueva sigue el README y conserva los archivos privados. Para esta instalación ya inicializada ejecuta desde la raíz.

```powershell
$env:WEB_PORT = '3090'
docker compose -p yulisaspa-integracion --env-file .env.demo -f compose.yaml -f compose.tls.yaml --profile completo up -d --wait --wait-timeout 180
```

La configuración HTTPS requiere haber ejecutado `scripts/tls-demo.ps1`. HTTP abre en `http://127.0.0.1:3090/index.html` y HTTPS en `https://127.0.0.1:3443/index.html`. El certificado pertenece a una CA de demostración local. La prueba automatizada valida esa CA explícitamente.

## Recorrido

1. Abre el portal y pide «¿Qué servicios de manicure tienen?». Comprueba nombres e importes con el catálogo de la interfaz.
2. Pide «Junta tratamientos de cabello y uñas con S/ 85 y 90 minutos». Revisa la propuesta y el total acumulado.
3. En una nueva conversación pide «Quiero reservar manicure clásica el 10/01/2030 a las 11:00». La cita demo provoca un cruce. Continúa con «13:30» y abre el formulario desde el enlace de disponibilidad.
4. Entra como administración con `admin@example.test`. La contraseña de esta instalación se encuentra en el archivo privado `.env.qa`.
5. Abre `/lia-lab.html` y repite la combinación del paso 2. Inspecciona TF-IDF, precondiciones, pesos, ranking, reglas y pasos de búsqueda. Separa las trazas operativas de las simulaciones de funciones de pertenencia.
6. Para mostrar titularidad y cambios de una cita usa el portal de `/mis-citas.html`. Administración entrega el código tras comprobar la identidad presencialmente. Consulta, reprograma y cancela solo la cita ficticia autorizada. Abre la auditoría desde el panel administrativo.
7. Para mostrar reservas y pagos completos reproduce la prueba de Chrome siguiente. Usa exclusivamente comprobantes ficticios.

```powershell
$env:YULISA_QA_URL = 'http://127.0.0.1:3090'
$env:YULISA_QA_DIR = '.qa-local/demostracion'
$env:YULISA_QA_DOCKER = '1'
node --env-file=backend/.env.demo --env-file=.env.qa tests/integration/portal-cliente.cjs --auditoria
node --env-file=backend/.env.demo --env-file=.env.qa tests/e2e/reserva-browser.cjs --auditoria
node --env-file=.env.qa tests/e2e/laboratorio-calculos.cjs
```

Si la sesión de equipo caduca, inicia sesión nuevamente. Si SQL o una API no responde, consulta `docker compose -p yulisaspa-integracion --env-file .env.demo ps` y los registros del servicio afectado. Conserva los volúmenes durante la recuperación. La medición del widget y las pruebas de recuperación están en `tests/e2e/latencia-lia.cjs` y `tests/integration/recuperacion-cierre.ps1`.
