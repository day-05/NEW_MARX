SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'YulisaSpaDB'
    OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero = N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email = 'clienta@example.test' AND dni = '00000002')
    THROW 51000, N'La migración solo es válida en la instancia aislada de demostración.', 1;

BEGIN TRANSACTION;

IF COL_LENGTH('dbo.servicios', 'modalidad_precio') IS NULL
BEGIN
    ALTER TABLE dbo.servicios ALTER COLUMN precio decimal(10,2) NULL;
    ALTER TABLE dbo.servicios ADD modalidad_precio varchar(12) NOT NULL CONSTRAINT DF_servicio_modalidad DEFAULT 'FIJO',
        precio_desde decimal(10,2) NULL, precio_hasta decimal(10,2) NULL, categoria nvarchar(80) NULL;
    EXEC sys.sp_executesql N'
        ALTER TABLE dbo.servicios ADD CONSTRAINT CK_servicio_modalidad CHECK (
            (modalidad_precio = ''FIJO'' AND precio IS NOT NULL AND precio_desde IS NULL AND precio_hasta IS NULL)
            OR (modalidad_precio = ''DESDE'' AND precio IS NULL AND precio_desde IS NOT NULL
                AND precio_desde > 0 AND (precio_hasta IS NULL OR precio_hasta >= precio_desde))
            OR (modalidad_precio = ''COTIZACION'' AND precio IS NULL AND precio_desde IS NULL AND precio_hasta IS NULL)
        );';
END;

COMMIT TRANSACTION;
