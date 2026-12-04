SET NOCOUNT ON;
IF DB_NAME() <> N'YulisaSpaDB' OR NOT EXISTS (
    SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo'
) THROW 51000, N'Base demo requerida.', 1;

EXECUTE AS USER = 'yulisa_auth';
IF HAS_PERMS_BY_NAME('dbo.usuarios','OBJECT','SELECT') <> 1
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.productos','OBJECT','UPDATE'),0) <> 0
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.pagos','OBJECT','SELECT'),0) <> 0
    THROW 51001, N'Permisos incorrectos para Auth.', 1;
REVERT;

EXECUTE AS USER = 'yulisa_catalog';
IF HAS_PERMS_BY_NAME('dbo.servicios','OBJECT','UPDATE') <> 1
    OR HAS_PERMS_BY_NAME('dbo.v_stock_demo_comprometido','OBJECT','SELECT') <> 1
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.clientes','OBJECT','SELECT'),0) <> 0
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.tienda_pedidos','OBJECT','SELECT'),0) <> 0
    THROW 51002, N'Permisos incorrectos para Catalog.', 1;
REVERT;

EXECUTE AS USER = 'yulisa_legacy';
IF HAS_PERMS_BY_NAME('dbo.citas','OBJECT','INSERT') <> 1
    OR HAS_PERMS_BY_NAME('dbo.productos','OBJECT','UPDATE','stock','COLUMN') <> 1
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.productos','OBJECT','UPDATE','precio','COLUMN'),0) <> 0
    OR ISNULL(HAS_PERMS_BY_NAME('dbo.usuarios','OBJECT','SELECT','password_hash','COLUMN'),0) <> 0
    THROW 51003, N'Permisos incorrectos para el backend.', 1;
REVERT;

SELECT N'Auth, Catalog y backend: límites de lectura y escritura verificados.' AS resultado;
