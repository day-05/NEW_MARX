# Relevo de YulisaSpa y LÍA

Actualizado el 3 de diciembre de 2026. Rama de trabajo `feature/finalizacion-yulisaspa`, basada en `d33b513`. El historial local y los cambios sin commit se respaldaron antes de crear esta copia. La rama `desarrollo` conserva el trabajo original.

## Recepción del repositorio

- El commit común es `2673899`. El remoto ya incorpora los cambios de checkout, seguimiento y tienda. La comparación se hizo con `frontend/public/` y conserva las mejoras remotas de aislamiento de bolsa por sesión, gateway y LÍA.
- Compose contiene siete componentes. Auth, Catalog y el backend anterior reciben rutas del gateway. LÍA consulta las API de negocio sin acceso directo a SQL. Reservas, pedidos y pagos conservan sus transacciones en el backend anterior. [Arquitectura](docs/arquitectura/README.md)
- El gateway genera sus identificadores de correlación y descarta cabeceras internas recibidas del cliente. El catálogo exige el token interno.

## Estado

LÍA está integrada con el chat aprobado y con el Laboratorio de IA. En Docker Compose el frontend se sirve con Nginx en `http://localhost:3000/index.html`; Nginx hace de proxy same-origin de `/api` y `/uploads`. Express queda como API interna y conserva el servido de estáticos para el desarrollo local sin contenedores. El laboratorio se abre en `http://localhost:3000/lia-lab.html` con la cuenta de administración. El catálogo de desarrollo está en una instancia nueva de SQL Server 2025, expuesta solo en `127.0.0.1:14330`. Incluye nueve servicios y ocho productos añadidos, todos de demostración. Los productos añadidos están agrupados en Cabello, Rostro y Uñas. Uno de los artículos empieza sin existencias para verificar esa respuesta de LÍA.

## Instalación en otra computadora

Requisitos verificados localmente: Windows, Docker Desktop con Compose, Node.js 24 y Python 3.11.

Desde la raíz del proyecto, en PowerShell:

```powershell
& .\scripts\configurar-demo.ps1
docker compose --env-file .env.demo up -d --wait --wait-timeout 120
docker compose --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -i /demo/base.sql'
docker compose --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -i /demo/catalogo.sql'
npm.cmd --prefix backend ci
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r lia-service/requirements.txt
.\.venv\Scripts\python.exe lia-service/entrenar.py
```

Ejecuta `/demo/base.sql` una sola vez, sobre el contenedor y volumen nuevos. El script aborta si la base ya existe. Si el volumen ya se inicializó, conserva las credenciales de ambos archivos `.env.demo` y puedes volver a ejecutar `catalogo.sql` con los datos de prueba existentes. El comando `docker compose stop` conserva el volumen. Los archivos generados con contraseñas son locales a cada instalación.

La imagen de SQL Server 2025 y la ruta de `sqlcmd` corresponden a la [guía de Microsoft para contenedores](https://learn.microsoft.com/sql/linux/install-upgrade/quickstart-install-docker).

Inicia Express y FastAPI en dos terminales:

```powershell
Set-Location backend
node --env-file=.env.demo src/app.js
```

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir lia-service --host 127.0.0.1 --port 8001 --env-file .env.demo --no-access-log
```

El acceso de demostración usa `admin@example.test` y `trabajadora@example.test`, con la contraseña demo de la instalación. El laboratorio requiere administración. El proyecto Compose separado es `yulisaspa-integracion`, con frontend 3090 y SQL 14330. [Instrucciones vigentes](README.md)

## Archivos y dependencias

- Infraestructura y catálogo en `compose.yaml`, `scripts/configurar-demo.ps1`, los dos `.env.example`, `database/catalogo-demo.sql` y `database/verificar-demo.sql`.
- Despliegue en cuatro servicios: `frontend/Dockerfile` y `frontend/nginx.conf` (estáticos y proxy), `backend/Dockerfile` (API interna), `lia-service/Dockerfile` (agente interno) y `sql`. Solo el frontend y SQL publican puertos locales.
- Servicio FastAPI, NLP, dataset, entrenamiento, decisiones, memoria y herramientas en `lia-service/`. Depende de FastAPI, Uvicorn, scikit-learn, HTTPX, tzdata y python-dotenv.
- Integración Express y aislamiento de archivos en `backend/src/app.js`, `routes/lia.routes.js`, `config/archivos.js`, los dos middlewares de imágenes y `utils/tienda-archivos.js`.
- Interfaz del chat conectada en `frontend/js/lia.js`. Laboratorio en `frontend/lia-lab.html`, `frontend/js/lia-lab.js` y `frontend/css/lia-lab.css`.
- Pruebas en `lia-service/test_motor.py` y `backend/tests/lia.integracion.cjs`. Evidencias en [docs/evidencias-ia](docs/evidencias-ia/README.md).

## Pruebas reproducibles

Para las pruebas de navegador, instala Chrome y usa Node.js 24. Si Chrome está en otra carpeta, define `CHROME_BIN` con la ruta del ejecutable. Ejecuta estas pruebas en el entorno de demostración de esta guía, sin configurar transferencias reales.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s lia-service -v
$env:YULISA_DEMO_LOGIN_PASSWORD = Read-Host 'Contraseña de las cuentas de demostración'
node backend/tests/lia.integracion.cjs
node tests/conversations/conversaciones.cjs
node tests/e2e/sistema.cjs
node tests/e2e/bolsa.cjs --compra-demo
node --env-file=backend/.env.demo tests/e2e/reserva-browser.cjs
node --env-file=backend/.env.demo tests/e2e/catalogo-admin.cjs
node --test backend/tests/auth.unit.cjs
Push-Location backend
node --env-file=.env.demo tests/reservas.integracion.cjs
node --env-file=.env.demo tests/tienda.integracion.cjs
Pop-Location
```

El caso de tienda registra un pedido ficticio. El caso de reserva y atención retira solo los datos que crea. Las capturas, controles y resultados se guardan en [docs/qa](docs/qa/README.md). Usa `lia-service/entrenar.py --base` para reproducir V1 y `lia-service/entrenar.py` para reentrenar V2.

Para la agenda, usa `10/01/2030 a las 11:00` con manicure clásica. El turno cruza una cita ficticia. Luego pregunta `13:30` en la misma sesión para comprobar disponibilidad y el enlace al formulario. La prueba no crea reservas ni pedidos.

## Siguiente tarea prioritaria

Recuperar el informe original y `todos.zip` para contrastar la implementación con el curso. Después conviene reunir preguntas reales anonimizadas y etiquetadas para medir el clasificador en una población distinta, ajustar el umbral con validación y ampliar los casos de corrección conversacional. Los cambios y cancelaciones de cita requieren atención del equipo. El seguimiento de pedidos se completa en la página que solicita la clave privada. La memoria tiene una caducidad de 30 minutos y se reinicia con FastAPI.
