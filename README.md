# YulisaSpa y LÍA

Sistema universitario de gestión de belleza. Express sirve la interfaz y las operaciones de negocio. FastAPI ejecuta el agente académico y consulta las API de Express. SQL Server conserva precios, stock, servicios y agenda.

## Instalación local

Requisitos utilizados son Docker Desktop con Compose, Node.js 24 y Python 3.11 para las pruebas locales. El catálogo y las cuentas de prueba son ficticios.

```powershell
./scripts/configurar-demo.ps1
docker compose --env-file .env.demo up -d --wait --wait-timeout 120 sql
docker compose --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -i /demo/base.sql'
docker compose --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -i /demo/catalogo.sql'
npm.cmd --prefix backend ci
node --env-file=backend/.env.demo scripts/depurar-catalogo.cjs
docker compose --env-file .env.demo --profile completo up -d --build --wait --wait-timeout 180
```

El script base se ejecuta una sola vez en un volumen nuevo y aborta si encuentra la base existente. Para una instalación ya inicializada empieza por el último comando. Abre `http://localhost:3000/index.html`. Define `$env:WEB_PORT='3001'` si el puerto 3000 está ocupado. El perfil `completo` levanta cuatro servicios: `frontend` (Nginx, público), `backend` (API Express, interno), `lia` (FastAPI, interno) y `sql`. Nginx sirve los estáticos y hace de proxy same-origin de `/api` y `/uploads`. SQL publica únicamente el puerto local 14330 y FastAPI queda accesible dentro de la red de Compose. Los secretos se generan localmente. Conserva los archivos `.env.demo` para reutilizar el volumen existente.

Los archivos de clientes del contenedor se guardan en el volumen `backend-data`. Los archivos de la ejecución local previa están en `backend/.demo-data`. Al cambiar entre ambas ejecuciones los registros de SQL pueden hacer referencia a adjuntos del otro almacenamiento. Usa el mismo modo de ejecución durante un recorrido de pago y consulta de comprobantes.

## Desarrollo y verificación

Los comandos para ejecutar los procesos sin contenedores y las suites previas están en [RELEVO.md](RELEVO.md). Espera a que `/api/lia/health` responda antes de ejecutar las pruebas conversacionales.

```powershell
py -3.11 -m venv .venv
./.venv/Scripts/python.exe -m pip install -r lia-service/requirements.txt
./.venv/Scripts/python.exe -m unittest discover -s lia-service -v
./.venv/Scripts/python.exe lia-service/entrenar.py
node --test backend/tests/auth.unit.cjs
node qa/conversacion-real.cjs
node qa/dialogo-categorias.cjs
```

Chrome instalado permite ejecutar la suite de navegador con DevTools. `CHROME_BIN` configura su ejecutable. Las suites administrativas requieren `YULISA_DEMO_LOGIN_PASSWORD`. Introduce la contraseña demo de tu instalación en esa variable de entorno.

Consulta [la arquitectura](docs/arquitectura/README.md), [las evidencias de refactorización](docs/refactorizacion/README.md) y [las pruebas anteriores](docs/qa/README.md).
