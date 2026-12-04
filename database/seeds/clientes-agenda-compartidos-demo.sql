-- Solo datos ficticios de demostración; nunca usar en producción ni en otra base.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
IF DB_NAME() <> N'YulisaSpaDB'
    OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email='clienta@example.test' AND dni='00000002')
    THROW 51000, N'Solo se permite en la base aislada de demostración.', 1;

DECLARE @filas TABLE (n int PRIMARY KEY, dni char(8), email varchar(150), fecha date, hora time(0), servicio nvarchar(150));
INSERT @filas
SELECT n,
    '0001' + RIGHT('0000' + CAST(n AS varchar(4)), 4),
    'demo-compartida-' + RIGHT('00' + CAST(n AS varchar(2)), 2) + '@example.test',
    DATEADD(day, (n + 1) / 2, CAST(DATEADD(hour, -5, SYSUTCDATETIME()) AS date)),
    CASE WHEN n % 2 = 1 THEN CAST('10:00' AS time(0)) ELSE CAST('15:00' AS time(0)) END,
    CASE n % 4 WHEN 0 THEN N'Manicure clásica' WHEN 1 THEN N'Pedicure spa'
        WHEN 2 THEN N'Diseño de cejas' ELSE N'Limpieza facial suave' END
FROM (VALUES (1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),
    (13),(14),(15),(16),(17),(18),(19),(20),(21),(22),(23),(24)) v(n);

IF (SELECT COUNT(*) FROM dbo.servicios WHERE nombre IN
        (N'Manicure clásica', N'Pedicure spa', N'Diseño de cejas', N'Limpieza facial suave')
        AND estado=1 AND modalidad_precio='FIJO' AND precio IS NOT NULL AND duracion_minutos BETWEEN 1 AND 180) <> 4
    THROW 51001, N'Faltan servicios con precio y duración fijos de la demo.', 1;

BEGIN TRANSACTION;
IF EXISTS (SELECT 1 FROM @filas f JOIN dbo.clientes c ON c.dni=f.dni OR c.email=f.email
    WHERE c.dni<>f.dni OR c.email<>f.email)
    THROW 51002, N'Un identificador sintético pertenece a otro cliente.', 1;

INSERT dbo.clientes(dni,nombres,apellidos,email,fecha_registro)
SELECT f.dni, 'Persona', 'Demo ' + RIGHT('00' + CAST(f.n AS varchar(2)), 2), f.email, SYSDATETIME()
FROM @filas f WHERE NOT EXISTS (SELECT 1 FROM dbo.clientes c WHERE c.dni=f.dni);

IF EXISTS (SELECT 1 FROM @filas f JOIN dbo.servicios s ON s.nombre=f.servicio
    JOIN dbo.citas c ON c.fecha=f.fecha AND c.estado IN ('PENDIENTE','CONFIRMADA')
        AND c.hora_inicio<DATEADD(minute,s.duracion_minutos,f.hora) AND c.hora_fin>f.hora
    WHERE c.observaciones IS NULL OR c.observaciones<>('DEMO-COMPARTIDA-v1:' + CAST(f.n AS varchar(2))))
    THROW 51003, N'Una hora de demostración coincide con otra cita existente.', 1;

INSERT dbo.citas(id_cliente,fecha,hora_inicio,hora_fin,estado,observaciones,fecha_creacion)
SELECT c.id_cliente,f.fecha,f.hora,DATEADD(minute,s.duracion_minutos,f.hora),
    'PENDIENTE','DEMO-COMPARTIDA-v1:' + CAST(f.n AS varchar(2)),SYSDATETIME()
FROM @filas f JOIN dbo.clientes c ON c.dni=f.dni AND c.email=f.email
JOIN dbo.servicios s ON s.nombre=f.servicio
WHERE NOT EXISTS (SELECT 1 FROM dbo.citas x WHERE x.observaciones='DEMO-COMPARTIDA-v1:' + CAST(f.n AS varchar(2)));

INSERT dbo.cita_detalle(id_cita,id_servicio,cantidad,precio_unitario)
SELECT c.id_cita,s.id_servicio,1,s.precio
FROM @filas f JOIN dbo.clientes cl ON cl.dni=f.dni AND cl.email=f.email
JOIN dbo.citas c ON c.id_cliente=cl.id_cliente AND c.observaciones='DEMO-COMPARTIDA-v1:' + CAST(f.n AS varchar(2))
JOIN dbo.servicios s ON s.nombre=f.servicio
WHERE NOT EXISTS (SELECT 1 FROM dbo.cita_detalle d WHERE d.id_cita=c.id_cita);

IF (SELECT COUNT(*) FROM dbo.clientes WHERE email LIKE 'demo-compartida-%@example.test')<>24
    OR (SELECT COUNT(*) FROM dbo.citas WHERE observaciones LIKE 'DEMO-COMPARTIDA-v1:%')<>24
    THROW 51004, N'La carga sintética no quedó completa.', 1;
COMMIT TRANSACTION;
