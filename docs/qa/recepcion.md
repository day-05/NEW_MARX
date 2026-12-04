# Validación de la integración

Las pruebas de esta fase se ejecutaron el 3 de diciembre de 2026 contra `yulisaspa-integracion`, con siete contenedores, una base SQL de demostración y Chrome local. La línea base recuperada es `d33b513` y las primeras correcciones del gateway están en `befed83`. Este archivo, los comandos y los datos de prueba versionados acompañan el cambio que los valida.

| Evidencia | Verificación | Resultado | Uso en el informe |
| --- | --- | --- | --- |
| `catalogo-precios-escritorio.png`, `catalogo-precios-movil.png`, `catalogo-productos-movil.png` | Navegación y precios a 1440 y 390 píxeles | 54 servicios, 36 productos y tres modalidades sin desbordamiento horizontal | Catálogo e interfaz |
| `lia-recepcion.{json,csv}` | LÍA mediante gateway, Express, FastAPI y SQL Server | 100 consultas aisladas y 20 diálogos de dos turnos. 140 de 140 turnos aprobados. Cero coincidencias textuales normalizadas con el entrenamiento | Agente y verificación |
| `medicion-recepcion.json` | Ejecución de cuatro clasificadores | 384 ejemplos de entrenamiento, 34 históricos y 51 sintéticos independientes | Evaluación y matrices de confusión |
| `validacion-recepcion.md` | Modelo PEAS, función de utilidad y trazas | 17 pruebas del motor, incluida comparación de A* con referencia exhaustiva | Diseño del agente |
| `verificar-permisos-demo.sql` | Permisos asignados a las cuentas del motor SQL | Comprobaciones positivas y negativas de Auth, Catalog y backend | Infraestructura y seguridad |
| `microservicios.cjs`, `lia.integracion.cjs`, `servicio-precio.unit.cjs` | API y compatibilidad de precios | 8 resultados de Node aprobados, con 18 mensajes dentro de la suite de LÍA | Integración |

Las capturas y las transcripciones nuevas se generan localmente en `.qa-local/`. El repositorio incluye las pruebas y las [métricas de modelos](../evidencias-ia/medicion-recepcion.json). Los resultados conversacionales evalúan los casos de esta suite. La evaluación con mensajes reales anonimizados sigue pendiente.

## Comandos

Con el [entorno local iniciado](../../README.md), ejecuta desde la raíz del worktree.

```powershell
$env:WEB_PORT = "3090"
$env:YULISA_QA_URL = "http://127.0.0.1:3090"
$env:BASE_URL = $env:YULISA_QA_URL
$env:YULISA_QA_DIR = Join-Path (Get-Location) ".qa-local"
$env:YULISA_QA_DOCKER = "1"
$env:NODE_PATH = (Resolve-Path backend/node_modules).Path
node --env-file=backend/.env.demo --env-file=.env.qa --test tests/integration/microservicios.cjs backend/tests/lia.integracion.cjs services/catalog-service/tests/servicio-precio.unit.cjs
node tests/conversations/recepcion.cjs
node tests/e2e/precios.cjs
```

Para repetir la comprobación de permisos sin modificar registros, ejecuta dentro del SQL aislado.

```powershell
docker compose -p yulisaspa-integracion --env-file .env.demo cp database/scripts/verificar-permisos-demo.sql sql:/tmp/verificar-permisos-demo.sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -d YulisaSpaDB -f 65001 -i /tmp/verificar-permisos-demo.sql'
```
