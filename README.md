# YulisaSpa y LÍA

Proyecto académico del curso de Sistemas Inteligentes, Universidad Nacional Hermilio Valdizán, Grupo 9. La propuesta local para **YULISA GONZALEZ ESTUDIO ESTÉTICA-BELLEZA-BROWS** integra un portal de gestión con LÍA, un agente conversacional en FastAPI. Los recorridos del entorno de demostración usan datos ficticios.

## Instalación local

Requisitos utilizados son Docker Desktop con Compose, Node.js 24 y Python 3.11 para las pruebas locales. El catálogo y las cuentas de prueba son ficticios.

```powershell
./scripts/configurar-demo.ps1
$env:WEB_PORT = "3090"
docker compose -p yulisaspa-integracion --env-file .env.demo up -d --wait --wait-timeout 180 sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -i /demo/base.sql'
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -i /demo/catalogo.sql'
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /demo/modalidades.sql; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /demo/catalogo-academico.sql'
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /demo/refinar-servicios.sql; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /demo/refinar-productos.sql'
& .\scripts\preparar-permisos-demo.ps1
& .\scripts\migrar-cierre-demo.ps1 -Migracion 003_acceso_clientes_demo
& .\scripts\migrar-cierre-demo.ps1 -Migracion 004_auditoria_citas_demo
& .\scripts\preparar-permisos-demo.ps1 -Dominio clientes
& .\scripts\preparar-permisos-demo.ps1 -Dominio agenda
docker compose -p yulisaspa-integracion --env-file .env.demo --profile completo up -d --build --wait --wait-timeout 180
npm.cmd --prefix backend ci
node --env-file=backend/.env.demo scripts/preparar-accesos-demo.cjs
```

### Datos ficticios compartidos (opcional, también para instalaciones existentes)

La rama incluye `database/seeds/clientes-agenda-compartidos-demo.sql`: crea **24 clientes sintéticos y 24 solicitudes de cita pendientes** en los 12 días posteriores a la carga, a las 10:00 y 15:00. No genera pagos ni confirmaciones; usa precios y duraciones de servicios ya incluidos. Para cargarlos en la **base demo aislada** después de los seeds de catálogo:

```powershell
docker compose -p yulisaspa-integracion --env-file .env.demo cp database/seeds/clientes-agenda-compartidos-demo.sql sql:/tmp/clientes-agenda-compartidos-demo.sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /tmp/clientes-agenda-compartidos-demo.sql'
node --env-file=backend/.env.demo --env-file=.env.qa tests/integration/datos-compartidos-demo.cjs
```

Se puede repetir: no duplica clientes ni citas. Solo contiene datos ficticios `example.test`; las cuentas de demostración documentadas abajo son ficticias y el archivo `.env.qa` de cada instalación sigue fuera de Git.

Las ilustraciones proporcionadas para el catálogo están organizadas en `frontend/public/assets/catalogo/servicios/` y `frontend/public/assets/catalogo/productos/` (WebP). Se muestran automáticamente en servicios, reservas y tienda para nombres coincidentes, sin escribir rutas en SQL. Una fotografía propia subida desde administración tiene prioridad. **Son ilustraciones, no fotografías de clientas ni resultados reales**; la galería de transformaciones reales permanece separada. Verifica la correspondencia con `node tests/integration/imagenes-catalogo.cjs` con la demo en marcha.

Para poblar **pagos, boletas, más citas y pedidos de tienda**, ejecuta después el segundo seed. Es una simulación académica, **no representa cobros, vouchers ni boletas fiscales reales**:

```powershell
docker compose -p yulisaspa-integracion --env-file .env.demo cp database/seeds/operaciones-compartidas-demo.sql sql:/tmp/operaciones-compartidas-demo.sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /tmp/operaciones-compartidas-demo.sql'
node --env-file=backend/.env.demo --env-file=.env.qa tests/integration/operaciones-compartidas-demo.cjs
```

Añade 20 citas sintéticas (8 atendidas históricas, 8 futuras confirmadas y 4 pendientes), 20 adelantos de simulación (4 pendientes), 8 boletas `DEMO-CITA-`, 12 pedidos `D-` (8 pagados de demostración y 4 pendientes), 8 pagos y 8 boletas `BD-` de tienda. Los datos quedan visibles en las pantallas de administración; los pedidos demo no descuentan inventario. Los pagos demo de tienda apuntan al comprobante ilustrativo incorporado en la aplicación, no a un voucher. Repetir el seed no duplica filas; si la carga está incompleta, se detiene en vez de corregir o borrar datos. **No uses ni exportes estos importes como ventas reales** ni ejecutes el seed fuera de la base aislada.

Para completar la agenda y la tienda de la demo, carga después estos dos seeds. También son repetibles y solo escriben en la base aislada:

```powershell
docker compose -p yulisaspa-integracion --env-file .env.demo cp database/seeds/pedidos-adicionales-demo.sql sql:/tmp/pedidos-adicionales-demo.sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /tmp/pedidos-adicionales-demo.sql'
docker compose -p yulisaspa-integracion --env-file .env.demo cp database/seeds/agenda-diaria-demo.sql sql:/tmp/agenda-diaria-demo.sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /tmp/agenda-diaria-demo.sql'
```

`pedidos-adicionales-demo.sql` agrega 3 pedidos `D-` pendientes hasta completar **15**; `agenda-diaria-demo.sql` garantiza **al menos una cita por día durante 30 días**. Ninguno registra pagos ni movimientos de inventario.

### Cuentas de demostración

| Rol | Correo | Contraseña |
|---|---|---|
| Administración | `admin@salonbelleza.com` | `Admin123` |
| Trabajadora | `ana@salonbelleza.com` | `Ana123` |

Son cuentas ficticias para la demo local en `127.0.0.1`. No las reutilices en otro entorno ni expongas la aplicación públicamente. La guía completa para levantar el sistema está en [docs/BLOG_LEVANTAR_SISTEMA.md](docs/BLOG_LEVANTAR_SISTEMA.md).

Ejecuta `/demo/base.sql` una vez en un volumen nuevo. El script aborta si encuentra una base existente. Los scripts del catálogo y modalidades se pueden repetir en la base de demostración. Para volver a iniciar el proyecto, conserva los archivos `.env.demo`, define `WEB_PORT=3090` como en el ejemplo e inicia el perfil completo. Abre `http://127.0.0.1:3090/index.html`. Nginx entrega el frontend y reenvía `/api` y `/uploads` al gateway. Solo se publican en loopback el frontend y el SQL aislado, en el puerto 14330. [Arquitectura y propiedad actual de dominios](docs/arquitectura/README.md)

En una instalación nueva, `preparar-accesos-demo.cjs` prepara dos cuentas ficticias y guarda su acceso en `.env.qa`, un archivo privado local. Si ese archivo contiene correos y contraseñas diferenciados para administración y trabajadora, el script los aplica; el archivo sigue siendo privado y no se publica. Consulta allí los datos vigentes de cada computadora. Ejecuta la inicialización de usuarios SQL antes de arrancar el perfil completo, pues cada servicio utiliza una cuenta de alcance limitado.

Los archivos de clientes del contenedor se guardan en el volumen `backend-data`. Los archivos de la ejecución local previa están en `backend/.demo-data`. Al cambiar entre ambas ejecuciones los registros de SQL pueden hacer referencia a adjuntos del otro almacenamiento. Usa el mismo modo de ejecución durante un recorrido de pago y consulta de comprobantes.

## Desarrollo y verificación

El portal HTTPS de demostración se habilita con `& .\scripts\tls-demo.ps1`. La prueba de confianza usa la CA local y mantiene la verificación del certificado activa. [Alcance y comprobación de seguridad](docs/SEGURIDAD_CIERRE_LOCAL.md)

Los comandos para ejecutar los procesos sin contenedores y las suites previas están en [RELEVO.md](RELEVO.md). Espera a que `/api/lia/health` responda antes de ejecutar las pruebas conversacionales.

```powershell
py -3.11 -m venv .venv
./.venv/Scripts/python.exe -m pip install -r lia-service/requirements.txt
./.venv/Scripts/python.exe -m unittest discover -s lia-service -v
node --test backend/tests/auth.unit.cjs
node tests/conversations/conversacion-real.cjs
node tests/conversations/dialogo-categorias.cjs
```

Chrome instalado permite ejecutar la suite de navegador con DevTools. `CHROME_BIN` configura su ejecutable. Ejecuta las suites E2E solo contra la instancia ficticia. Las pruebas administrativas requieren una cuenta demo y su contraseña en `YULISA_DEMO_LOGIN_PASSWORD`.

Consulta [la arquitectura](docs/arquitectura/README.md), [la verificación de la recepción](docs/qa/recepcion.md), [las evidencias de refactorización](docs/refactorizacion/README.md) y [las pruebas anteriores](docs/qa/README.md).

## Actualización del 4 de diciembre de 2026

La copia local se actualizó desde `d33b513` hasta `45d85aa` en `feature/finalizacion-yulisaspa`. La demo de esta computadora utiliza `yulisaspa-integracion`, HTTP en 3090, HTTPS en 3443 y SQL en 14330. Los modelos persistidos se conservan al actualizar la arquitectura. [Verificación de la actualización](docs/qa/actualizacion-2026-12-04.md)

## Entrega académica local

Agenda y Clientes quedaron validados en la base funcional `db75434`. La entrega consolida la matriz detallada y las 44 capturas definitivas. La demo está preparada para sustentación con 14 requisitos cumplidos en su alcance, tres parciales y uno sin evaluar para su objetivo final. Los límites de especialidades, comunicación interna, cifrado en reposo y disponibilidad se declaran en el informe. [Cierre técnico](docs/qa/cierre-definitivo.md) · [Guía de demostración](docs/GUIA_DEMOSTRACION.md) · [Capturas finales](docs/evidencias-ia/capturas-finales/README.md) · [Matriz de requisitos](docs/MATRIZ_TRAZABILIDAD_REQUERIMIENTOS.md)
> **Sincronización, 4 de diciembre de 2026.** La rama oficial ya estaba limpia en `9f37595`, igual que GitHub tras `fetch`; `45d85aa` es anterior. Respaldo local: `respaldo/local-20261204-9f37595`. Las mejoras conversacionales, el catálogo y el modelo V3 ya estaban publicados; no hubo conflicto ni reentrenamiento. La espera del test de bolsa se publicó en `addbf15`. Esta instalación conserva nueve contenedores saludables, HTTP 3090, HTTPS 3443 y SQL 14330. [Verificación de la sesión](docs/ESTADO_EJECUCION_PROMPT.md).

## Demostración sin conexión para CD

`YulisaSpa-Demo-CD/` es una copia del frontend con datos congelados que se abre con doble clic en `index.html`, sin Docker, Node, Python ni SQL Server. Incluye portada, catálogo, tienda con pago simulado, reserva simulada, panel de administración y el chat de LÍA.

- Generar: con los nueve contenedores levantados, ejecuta `node scripts/generar-demo-offline.cjs`. Captura las respuestas de la API en `datos-demo.js` y copia el sitio.
- Probar: `node tests/e2e/demo-offline.cjs` abre la demo con Chrome sobre `file://` y verifica portada, LÍA, tienda, reserva y panel.
- Entregar: comprime la carpeta como `YulisaSpa-Demo-CD.zip`. Ambos quedan fuera de Git.
- Límites: los datos están congelados; reservas, pagos y pedidos son simulados y no se guarda nada. No exponer la carpeta a Internet.

Cuentas de la demo sin conexión: `admin@salonbelleza.com` / `Admin123` y `ana@salonbelleza.com` / `Ana123`. Son ficticias y solo sirven para la demostración local.
