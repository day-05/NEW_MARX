SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() <> N'YulisaSpaDB' OR OBJECT_ID(N'dbo.cliente_accesos','U') IS NULL
    OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email='clienta@example.test' AND dni='00000002')
    THROW 51000, N'Se requiere SQL aislado con el portal inicializado.', 1;

BEGIN TRANSACTION;
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name=N'yulisa_clientes')
    CREATE LOGIN yulisa_clientes WITH PASSWORD=N'$(DomainPassword)', DEFAULT_DATABASE=YulisaSpaDB, CHECK_POLICY=ON;
IF DATABASE_PRINCIPAL_ID(N'yulisa_clientes') IS NULL CREATE USER yulisa_clientes FOR LOGIN yulisa_clientes;
GRANT SELECT, INSERT ON dbo.clientes TO yulisa_clientes;
GRANT SELECT, INSERT ON dbo.cliente_accesos TO yulisa_clientes;
GRANT UPDATE ON dbo.cliente_accesos(consumido_utc,intentos) TO yulisa_clientes;
COMMIT TRANSACTION;
