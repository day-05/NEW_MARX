SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() <> N'YulisaSpaDB' OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email='clienta@example.test' AND dni='00000002')
    THROW 51000, N'Solo se puede migrar la base aislada de demostración.', 1;

BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.cliente_accesos', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.cliente_accesos (
        codigo_hash binary(32) NOT NULL PRIMARY KEY,
        id_cliente int NOT NULL REFERENCES dbo.clientes(id_cliente),
        id_emisor int NOT NULL REFERENCES dbo.usuarios(id_usuario),
        vence_utc datetime2(0) NOT NULL,
        intentos tinyint NOT NULL DEFAULT 0 CHECK (intentos <= 5),
        consumido_utc datetime2(0) NULL
    );
    CREATE INDEX IX_cliente_accesos_vencimiento ON dbo.cliente_accesos(vence_utc);
END;
IF DATABASE_PRINCIPAL_ID(N'yulisa_legacy') IS NULL THROW 51001, N'Prepara los permisos SQL antes de migrar.', 1;
GRANT SELECT, INSERT ON dbo.cliente_accesos TO yulisa_legacy;
GRANT UPDATE ON dbo.cliente_accesos(consumido_utc, intentos) TO yulisa_legacy;
COMMIT TRANSACTION;
