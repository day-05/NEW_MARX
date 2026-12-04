SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() <> N'YulisaSpaDB' OR OBJECT_ID(N'dbo.auditoria_citas','U') IS NULL
    OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email='clienta@example.test' AND dni='00000002')
    THROW 51000, N'Se requiere SQL aislado con auditoría inicializada.', 1;

BEGIN TRANSACTION;
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name=N'yulisa_agenda')
    CREATE LOGIN yulisa_agenda WITH PASSWORD=N'$(DomainPassword)', DEFAULT_DATABASE=YulisaSpaDB, CHECK_POLICY=ON;
IF DATABASE_PRINCIPAL_ID(N'yulisa_agenda') IS NULL CREATE USER yulisa_agenda FOR LOGIN yulisa_agenda;
GRANT SELECT ON dbo.clientes (id_cliente,dni,nombres,apellidos,telefono,email) TO yulisa_agenda;
GRANT SELECT ON dbo.trabajadores (id_trabajador,id_usuario,estado,nombres,apellidos) TO yulisa_agenda;
GRANT SELECT ON dbo.usuarios (id_usuario,id_rol,estado) TO yulisa_agenda;
GRANT SELECT ON dbo.servicios TO yulisa_agenda;
GRANT SELECT, INSERT, UPDATE ON dbo.citas TO yulisa_agenda;
GRANT SELECT, INSERT, UPDATE ON dbo.cita_detalle TO yulisa_agenda;
GRANT SELECT, INSERT ON dbo.auditoria_citas TO yulisa_agenda;
DENY UPDATE, DELETE ON dbo.auditoria_citas TO yulisa_agenda;

-- Pagos conserva el cambio de estado dentro de la transacción del adelanto.
REVOKE INSERT, UPDATE ON dbo.citas FROM yulisa_legacy;
GRANT UPDATE ON dbo.citas(estado) TO yulisa_legacy;
REVOKE INSERT, UPDATE ON dbo.cita_detalle FROM yulisa_legacy;
REVOKE SELECT, INSERT ON dbo.cliente_accesos FROM yulisa_legacy;
REVOKE UPDATE ON dbo.cliente_accesos(consumido_utc,intentos) FROM yulisa_legacy;
COMMIT TRANSACTION;
