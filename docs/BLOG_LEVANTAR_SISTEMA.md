# Cómo levantar Yulisa Spa y LÍA desde cero

Esta guía reproduce la demostración local del proyecto **YulisaSpa y LÍA** en Windows con Docker Desktop. Todo el recorrido usa datos ficticios: no hay clientas, cobros ni boletas reales.

> **Importante:** la aplicación queda publicada solo en `127.0.0.1`. No la expongas a Internet: las cuentas de demostración tienen claves débiles a propósito.

## Requisitos

- Docker Desktop con Compose.
- Node.js 24 (para los scripts y las pruebas).
- PowerShell 7 o Windows PowerShell 5.1.
- Chrome instalado si vas a ejecutar las pruebas de navegador.
- Python 3.11 solo si quieres correr LÍA fuera de contenedores.

## 1. Descargar el proyecto

```powershell
git clone https://github.com/day-05/NEW_MARX.git
cd NEW_MARX
git checkout main
```

## 2. Crear la configuración local

```powershell
./scripts/configurar-demo.ps1
$env:WEB_PORT = "3090"
```

El script genera `.env.demo` y `backend/.env.demo` con una clave aleatoria para SQL. Esos archivos son privados y no se publican.

## 3. Crear la base de datos demo

```powershell
docker compose -p yulisaspa-integracion --env-file .env.demo up -d --wait --wait-timeout 180 sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -i /demo/base.sql'
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -i /demo/catalogo.sql'
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /demo/modalidades.sql; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /demo/catalogo-academico.sql'
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /demo/refinar-servicios.sql; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /demo/refinar-productos.sql'
```

`/demo/base.sql` se ejecuta una sola vez sobre un volumen nuevo. Los demás seeds de catálogo sí se pueden repetir.

## 4. Preparar permisos y migraciones

```powershell
& .\scripts\preparar-permisos-demo.ps1
& .\scripts\migrar-cierre-demo.ps1 -Migracion 003_acceso_clientes_demo
& .\scripts\migrar-cierre-demo.ps1 -Migracion 004_auditoria_citas_demo
& .\scripts\preparar-permisos-demo.ps1 -Dominio clientes
& .\scripts\preparar-permisos-demo.ps1 -Dominio agenda
```

## 5. Arrancar los nueve servicios

```powershell
docker compose -p yulisaspa-integracion --env-file .env.demo --profile completo up -d --build --wait --wait-timeout 180
npm.cmd --prefix backend ci
```

Cuando termine, comprueba que los contenedores estén saludables:

```powershell
docker compose -p yulisaspa-integracion --env-file .env.demo --profile completo ps
```

## 6. Crear las cuentas de demostración

Crea el archivo privado `.env.qa` con estas cuatro líneas:

```powershell
@'
YULISA_DEMO_ADMIN_EMAIL=admin@salonbelleza.com
YULISA_DEMO_ADMIN_PASSWORD=Admin123
YULISA_DEMO_WORKER_EMAIL=ana@salonbelleza.com
YULISA_DEMO_WORKER_PASSWORD=Ana123
'@ | Set-Content -Encoding UTF8 .env.qa

node --env-file=backend/.env.demo scripts/preparar-accesos-demo.cjs
```

Si no creas `.env.qa`, el script genera claves aleatorias y las guarda ahí. En ese caso lee ese archivo para conocer los accesos.

## 7. Cargar los datos ficticios compartidos (opcional)

Estos seeds solo funcionan sobre la base demo aislada y se pueden repetir sin duplicar filas. Ejecútalos en este orden:

```powershell
docker compose -p yulisaspa-integracion --env-file .env.demo cp database/seeds/clientes-agenda-compartidos-demo.sql sql:/tmp/clientes.sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /tmp/clientes.sql'

docker compose -p yulisaspa-integracion --env-file .env.demo cp database/seeds/operaciones-compartidas-demo.sql sql:/tmp/operaciones.sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /tmp/operaciones.sql'

docker compose -p yulisaspa-integracion --env-file .env.demo cp database/seeds/pedidos-adicionales-demo.sql sql:/tmp/pedidos-adicionales.sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /tmp/pedidos-adicionales.sql'

docker compose -p yulisaspa-integracion --env-file .env.demo cp database/seeds/agenda-diaria-demo.sql sql:/tmp/agenda-diaria.sql
docker compose -p yulisaspa-integracion --env-file .env.demo exec -T sql bash -ec 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -f 65001 -d YulisaSpaDB -i /tmp/agenda-diaria.sql'
```

Qué agrega cada uno:

| Seed | Contenido |
|---|---|
| `clientes-agenda-compartidos-demo.sql` | 24 clientes ficticios y 24 citas pendientes |
| `operaciones-compartidas-demo.sql` | 20 citas, 20 adelantos, 8 boletas de cita, 12 pedidos `D-` y 8 boletas de tienda |
| `pedidos-adicionales-demo.sql` | 3 pedidos `D-` pendientes más, hasta completar 15 |
| `agenda-diaria-demo.sql` | Al menos una cita por día durante los próximos 30 días |

## 8. Abrir la aplicación

Abre **http://127.0.0.1:3090/index.html**.

### Cuentas de demostración

| Rol | Correo | Contraseña |
|---|---|---|
| Administración | `admin@salonbelleza.com` | `Admin123` |
| Trabajadora | `ana@salonbelleza.com` | `Ana123` |

Estas cuentas son ficticias y solo sirven para esta demo local. No las reutilices en otro entorno ni expongas la aplicación a Internet.

## Recorrido sugerido

1. Portada: servicios, galería, cortesías y chat de LÍA.
2. Tienda: catálogo, bolsa y pedido de demostración.
3. Reserva: disponibilidad, registro y adelanto simulado.
4. Administración: agenda, clientes, pagos, boletas, pedidos, inventario y configuración.
5. LÍA AI Lab: intenciones, objetivos, búsqueda, difuso y utilidad.

## Límites de la demostración

- Las ilustraciones del catálogo son generadas y no representan resultados reales de clientas.
- Los importes, pagos y boletas son simulaciones académicas; no son ventas ni comprobantes fiscales.
- Los pedidos `D-` no descuentan inventario.
- La aplicación está pensada para ejecutarse solo en `127.0.0.1`.
- No publiques `.env.demo`, `.env.qa` ni archivos de comprobantes.

Para el detalle técnico por dominio, consulta [DEMO_MICROSERVICIOS.md](DEMO_MICROSERVICIOS.md) y [GUIA_DEMOSTRACION.md](GUIA_DEMOSTRACION.md).
