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
docker compose -p yulisaspa-integracion --env-file .env.demo --profile completo up -d --build --wait --wait-timeout 180
```

Ejecuta los dos scripts SQL iniciales una vez en un volumen nuevo. El de base aborta si encuentra una base existente. Al abrir de nuevo el proyecto, basta iniciar el perfil completo conservando los archivos `.env.demo`. Abre `http://127.0.0.1:3090/index.html`. Nginx entrega el frontend y reenvía `/api` y `/uploads` al gateway. Docker define siete componentes. Solo se publican en loopback el frontend y el SQL aislado, en el puerto 14330. [Arquitectura y propiedad actual de dominios](docs/arquitectura/README.md)

Los archivos de clientes del contenedor se guardan en el volumen `backend-data`. Los archivos de la ejecución local previa están en `backend/.demo-data`. Al cambiar entre ambas ejecuciones los registros de SQL pueden hacer referencia a adjuntos del otro almacenamiento. Usa el mismo modo de ejecución durante un recorrido de pago y consulta de comprobantes.

## Desarrollo y verificación

Los comandos para ejecutar los procesos sin contenedores y las suites previas están en [RELEVO.md](RELEVO.md). Espera a que `/api/lia/health` responda antes de ejecutar las pruebas conversacionales.

```powershell
py -3.11 -m venv .venv
./.venv/Scripts/python.exe -m pip install -r lia-service/requirements.txt
./.venv/Scripts/python.exe -m unittest discover -s lia-service -v
./.venv/Scripts/python.exe lia-service/entrenar.py
node --test backend/tests/auth.unit.cjs
node tests/conversations/conversacion-real.cjs
node tests/conversations/dialogo-categorias.cjs
```

Chrome instalado permite ejecutar la suite de navegador con DevTools. `CHROME_BIN` configura su ejecutable. Ejecuta las suites E2E solo contra la instancia ficticia. Las pruebas administrativas requieren una cuenta demo y su contraseña en `YULISA_DEMO_LOGIN_PASSWORD`.

Consulta [la arquitectura](docs/arquitectura/README.md), [las evidencias de refactorización](docs/refactorizacion/README.md) y [las pruebas anteriores](docs/qa/README.md).
