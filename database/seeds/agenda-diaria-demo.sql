-- Cobertura de 30 dias a partir de manana; solo solicitudes academicas sin pago.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;

IF DB_NAME()<>N'YulisaSpaDB'
    OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE dni='00000002' AND email='clienta@example.test')
    THROW 51050, N'Solo se permite en la base de demostracion aislada.', 1;

DECLARE @cliente int=(SELECT id_cliente FROM dbo.clientes WHERE email='demo-compartida-01@example.test' AND dni='00010001');
DECLARE @servicio int, @precio decimal(10,2), @minutos int;
SELECT @servicio=id_servicio,@precio=precio,@minutos=duracion_minutos
FROM dbo.servicios WHERE nombre=N'Manicure clásica' AND estado=1 AND modalidad_precio='FIJO';
IF @cliente IS NULL OR @servicio IS NULL OR @precio IS NULL OR @minutos NOT BETWEEN 1 AND 180
    THROW 51051, N'Primero carga los clientes y el catalogo de la demo.', 1;

SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
BEGIN TRANSACTION;
DECLARE @dias TABLE(fecha date PRIMARY KEY);
;WITH numeros AS (SELECT 1 n UNION ALL SELECT n+1 FROM numeros WHERE n<30)
INSERT @dias(fecha)
SELECT DATEADD(day,n,CONVERT(date,DATEADD(hour,-5,SYSUTCDATETIME())))
FROM numeros OPTION (MAXRECURSION 30);

INSERT dbo.citas(id_cliente,fecha,hora_inicio,hora_fin,estado,observaciones,fecha_creacion)
SELECT @cliente,d.fecha,CONVERT(time,'10:00'),DATEADD(minute,@minutos,CONVERT(time,'10:00')),
    'PENDIENTE','DEMO-AGENDA-DIARIA-v1:'+CONVERT(char(10),d.fecha,23),SYSDATETIME()
FROM @dias d WHERE NOT EXISTS
    (SELECT 1 FROM dbo.citas c WITH (UPDLOCK,HOLDLOCK) WHERE c.fecha=d.fecha
        AND c.estado IN ('PENDIENTE','CONFIRMADA','ATENDIDA'));

INSERT dbo.cita_detalle(id_cita,id_servicio,cantidad,precio_unitario)
SELECT c.id_cita,@servicio,1,@precio FROM dbo.citas c JOIN @dias d ON d.fecha=c.fecha
WHERE c.observaciones='DEMO-AGENDA-DIARIA-v1:'+CONVERT(char(10),d.fecha,23)
    AND NOT EXISTS (SELECT 1 FROM dbo.cita_detalle cd WHERE cd.id_cita=c.id_cita);

IF EXISTS (SELECT 1 FROM @dias d WHERE NOT EXISTS
    (SELECT 1 FROM dbo.citas c WHERE c.fecha=d.fecha AND c.estado IN ('PENDIENTE','CONFIRMADA','ATENDIDA')))
    THROW 51052, N'No quedo una cita en cada fecha.', 1;
COMMIT TRANSACTION;
