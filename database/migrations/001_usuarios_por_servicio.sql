-- 001_usuarios_por_servicio.sql
-- Prepara usuarios SQL de mínimo privilegio para los servicios extraídos.
-- NO SE HA APLICADO: requiere autorización explícita antes de ejecutarse.
--
-- Uso previsto (SQL Server 2025, base YulisaSpaDB ya inicializada):
--   sqlcmd -S 127.0.0.1,14330 -U sa -C -b -i 001_usuarios_por_servicio.sql \
--     -v SvcAuthPassword="..." SvcCatalogPassword="..." SvcLegacyPassword="..."
-- Después, en cada servicio, configura DB_USER/DB_PASSWORD con esas credenciales.
-- El script no borra datos, no elimina usuarios existentes y se puede repetir.

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'YulisaSpaDB'
    THROW 50000, 'Ejecuta este script sobre YulisaSpaDB.', 1;

-- 1. Logins de servidor
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'yulisa_auth')
    CREATE LOGIN [yulisa_auth] WITH PASSWORD = N'$(SvcAuthPassword)', CHECK_POLICY = ON;
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'yulisa_catalog')
    CREATE LOGIN [yulisa_catalog] WITH PASSWORD = N'$(SvcCatalogPassword)', CHECK_POLICY = ON;
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'yulisa_legacy')
    CREATE LOGIN [yulisa_legacy] WITH PASSWORD = N'$(SvcLegacyPassword)', CHECK_POLICY = ON;

-- 2. Usuarios de base
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'yulisa_auth')
    CREATE USER [yulisa_auth] FOR LOGIN [yulisa_auth];
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'yulisa_catalog')
    CREATE USER [yulisa_catalog] FOR LOGIN [yulisa_catalog];
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'yulisa_legacy')
    CREATE USER [yulisa_legacy] FOR LOGIN [yulisa_legacy];

-- 3. auth-service: solo identidad y personal
GRANT SELECT ON dbo.roles TO [yulisa_auth];
GRANT SELECT, INSERT, UPDATE ON dbo.usuarios TO [yulisa_auth];
GRANT SELECT, INSERT, UPDATE ON dbo.trabajadores TO [yulisa_auth];

-- 4. catalog-service: catálogo e inventario
GRANT SELECT, INSERT, UPDATE ON dbo.servicios TO [yulisa_catalog];
GRANT SELECT, INSERT, UPDATE ON dbo.productos TO [yulisa_catalog];
GRANT SELECT, INSERT, UPDATE ON dbo.movimientos_inventario TO [yulisa_catalog];
GRANT SELECT, INSERT, UPDATE ON dbo.consumo_productos TO [yulisa_catalog];

-- 5. backend legacy: dominios aún no extraídos (reservas, pagos, boletas, configuración).
--    Al extraer cada dominio se le quitan estos permisos y se le dan solo a su servicio.
GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::dbo TO [yulisa_legacy];

PRINT 'Usuarios de servicio creados o ya existentes. Revisa los permisos antes de cambiar DB_USER.';
