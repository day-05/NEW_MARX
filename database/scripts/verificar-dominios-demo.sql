SET NOCOUNT ON;
IF DB_NAME() <> N'YulisaSpaDB' OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
    THROW 51000, N'Solo SQL de demostración.', 1;

EXECUTE AS USER = 'yulisa_clientes';
IF HAS_PERMS_BY_NAME('dbo.clientes','OBJECT','INSERT') <> 1
    OR HAS_PERMS_BY_NAME('dbo.cliente_accesos','OBJECT','UPDATE','consumido_utc','COLUMN') <> 1
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.citas','OBJECT','SELECT'),0) <> 0
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.pagos','OBJECT','SELECT'),0) <> 0
    THROW 51001, N'Permisos incorrectos para Clientes.', 1;
REVERT;

EXECUTE AS USER = 'yulisa_agenda';
IF HAS_PERMS_BY_NAME('dbo.citas','OBJECT','INSERT') <> 1
    OR HAS_PERMS_BY_NAME('dbo.auditoria_citas','OBJECT','INSERT') <> 1
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.auditoria_citas','OBJECT','DELETE'),0) <> 0
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.clientes','OBJECT','INSERT'),0) <> 0
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.pagos','OBJECT','UPDATE'),0) <> 0
    THROW 51002, N'Permisos incorrectos para Agenda.', 1;
REVERT;

EXECUTE AS USER = 'yulisa_legacy';
IF HAS_PERMS_BY_NAME('dbo.citas','OBJECT','UPDATE','estado','COLUMN') <> 1
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.citas','OBJECT','UPDATE','fecha','COLUMN'),0) <> 0
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.citas','OBJECT','INSERT'),0) <> 0
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.cliente_accesos','OBJECT','SELECT'),0) <> 0
    THROW 51003, N'El backend excede el alcance transaccional.', 1;
REVERT;

SELECT N'Permisos verificados para Clientes, Agenda y backend.' AS resultado;
