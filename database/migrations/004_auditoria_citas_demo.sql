SET XACT_ABORT ON;
IF DB_NAME() <> N'YulisaSpaDB' OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email='clienta@example.test' AND dni='00000002')
    THROW 51000, N'Solo se puede migrar la base aislada de demostración.', 1;

BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.auditoria_citas','U') IS NULL
BEGIN
    CREATE TABLE dbo.auditoria_citas (
        id_evento bigint IDENTITY NOT NULL PRIMARY KEY,
        operacion varchar(24) NOT NULL,
        fecha_utc datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        id_cita int NULL,
        id_actor int NOT NULL,
        tipo_actor varchar(12) NOT NULL CHECK (tipo_actor IN ('cliente','equipo')),
        origen varchar(18) NOT NULL CHECK (origen IN ('reserva','portal','administracion','lia')),
        estado_anterior varchar(30) NULL,
        estado_posterior varchar(30) NULL,
        resultado varchar(16) NOT NULL CHECK (resultado IN ('aplicado','autorizado'))
    );
    CREATE INDEX IX_auditoria_citas_historial ON dbo.auditoria_citas(id_cita,id_evento DESC);
END;
IF DATABASE_PRINCIPAL_ID(N'yulisa_legacy') IS NULL THROW 51001, N'Prepara los permisos SQL antes de migrar.', 1;
GRANT SELECT, INSERT ON dbo.auditoria_citas TO yulisa_legacy;
DENY UPDATE, DELETE ON dbo.auditoria_citas TO yulisa_legacy;
COMMIT TRANSACTION;
