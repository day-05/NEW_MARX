-- Datos academicos simulados: NO son cobros, vouchers ni comprobantes fiscales.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
IF DB_NAME()<>N'YulisaSpaDB' OR NOT EXISTS
    (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE dni='00000002' AND email='clienta@example.test')
    THROW 51030, N'Solo se permite en la base demo aislada.', 1;

SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
BEGIN TRANSACTION;
DECLARE @n TABLE(n int PRIMARY KEY, id_cliente int NOT NULL, id_servicio int NOT NULL,
    precio decimal(10,2) NOT NULL, minutos int NOT NULL);
INSERT @n
SELECT v.n,c.id_cliente,s.id_servicio,s.precio,s.duracion_minutos
FROM (VALUES (1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20)) v(n)
JOIN dbo.clientes c ON c.email='demo-compartida-'+RIGHT('00'+CONVERT(varchar(2),v.n),2)+'@example.test'
JOIN dbo.servicios s ON s.nombre=CASE v.n%4 WHEN 0 THEN N'Manicure clásica'
    WHEN 1 THEN N'Pedicure spa' WHEN 2 THEN N'Diseño de cejas' ELSE N'Limpieza facial suave' END
    AND s.estado=1 AND s.modalidad_precio='FIJO' AND s.precio>0 AND s.duracion_minutos BETWEEN 1 AND 180;
IF (SELECT COUNT(*) FROM @n)<>20 THROW 51031, N'Carga primero el seed de clientes y agenda.', 1;
IF EXISTS (SELECT 1 FROM dbo.citas WHERE observaciones LIKE 'DEMO-OPERACIONES-v1:%')
   OR EXISTS (SELECT 1 FROM dbo.tienda_pedidos WHERE numero LIKE 'D-C0DE%')
BEGIN
    IF (SELECT COUNT(*) FROM dbo.citas WHERE observaciones LIKE 'DEMO-OPERACIONES-v1:%')<>20
       OR (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE 'D-C0DE%')<>12
       OR (SELECT COUNT(*) FROM dbo.pagos p JOIN dbo.citas c ON c.id_cita=p.id_cita WHERE c.observaciones LIKE 'DEMO-OPERACIONES-v1:%')<>20
       OR (SELECT COUNT(*) FROM dbo.boletas WHERE numero_boleta LIKE 'DEMO-CITA-%')<>8
       OR (SELECT COUNT(*) FROM dbo.tienda_pagos v JOIN dbo.tienda_pedidos o ON o.id_pedido=v.id_pedido WHERE o.numero LIKE 'D-C0DE%')<>8
       OR (SELECT COUNT(*) FROM dbo.tienda_boletas WHERE numero_boleta LIKE 'BD-COMP-V1-%')<>8
        THROW 51032, N'La carga existe parcialmente; revisar antes de repetir.', 1;
    COMMIT TRANSACTION;
    RETURN;
END;

-- Ocho atenciones historicas, ocho futuras confirmadas y cuatro pendientes de pago.
IF EXISTS (SELECT 1 FROM @n n JOIN dbo.citas c
    ON c.fecha=DATEADD(day,30+n.n,CONVERT(date,DATEADD(hour,-5,SYSUTCDATETIME())))
    AND c.estado IN ('PENDIENTE','CONFIRMADA') AND c.hora_inicio<DATEADD(minute,n.minutos,CONVERT(time,'11:00'))
    AND c.hora_fin>CONVERT(time,'11:00') WHERE n.n>8)
    THROW 51036, N'Horario de la demo ya ocupado.', 1;
INSERT dbo.citas(id_cliente,id_trabajador,fecha,hora_inicio,hora_fin,estado,observaciones,fecha_creacion)
SELECT n.id_cliente,CASE WHEN n.n<=8 THEN t.id_trabajador END,
    CASE WHEN n.n<=8 THEN DATEADD(day,-n.n,CONVERT(date,DATEADD(hour,-5,SYSUTCDATETIME())))
         ELSE DATEADD(day,30+n.n,CONVERT(date,DATEADD(hour,-5,SYSUTCDATETIME()))) END,
    CONVERT(time,'11:00'),DATEADD(minute,n.minutos,CONVERT(time,'11:00')),
    CASE WHEN n.n<=8 THEN 'ATENDIDA' WHEN n.n<=16 THEN 'CONFIRMADA' ELSE 'PENDIENTE' END,
    'DEMO-OPERACIONES-v1:'+CONVERT(varchar(2),n.n)+' SIMULACION SIN COBRO',SYSDATETIME()
FROM @n n CROSS JOIN (SELECT TOP(1) id_trabajador FROM dbo.trabajadores WHERE estado=1 ORDER BY id_trabajador) t;
IF @@ROWCOUNT<>20 THROW 51033, N'Falta colaboradora activa.', 1;
INSERT dbo.cita_detalle(id_cita,id_servicio,cantidad,precio_unitario)
SELECT c.id_cita,n.id_servicio,1,n.precio FROM @n n JOIN dbo.citas c
  ON c.observaciones='DEMO-OPERACIONES-v1:'+CONVERT(varchar(2),n.n)+' SIMULACION SIN COBRO';
INSERT dbo.pagos(id_cita,metodo_pago,monto,estado,fecha_pago,fecha_validacion,usuario_validador,observacion)
SELECT c.id_cita,'OTRO',ROUND(n.precio/2,2),CASE WHEN n.n<=16 THEN 'APROBADO' ELSE 'PENDIENTE' END,
    SYSDATETIME(),CASE WHEN n.n<=16 THEN SYSDATETIME() END,
    CASE WHEN n.n<=16 THEN u.id_usuario END,
    'SIMULACION ACADEMICA - SIN TRANSACCION NI VOUCHER'
FROM @n n JOIN dbo.citas c ON c.observaciones='DEMO-OPERACIONES-v1:'+CONVERT(varchar(2),n.n)+' SIMULACION SIN COBRO'
CROSS JOIN (SELECT id_usuario FROM dbo.usuarios WHERE id_usuario=1 AND id_rol=1 AND estado=1) u;
IF @@ROWCOUNT<>20 THROW 51034, N'Falta administrador demo activo.', 1;
INSERT dbo.boletas(id_cita,numero_boleta,subtotal,adelanto,total,fecha_emision,estado)
SELECT c.id_cita,'DEMO-CITA-'+RIGHT('00'+CONVERT(varchar(2),n.n),2),
    n.precio,ROUND(n.precio/2,2),n.precio,SYSDATETIME(),'EMITIDA'
FROM @n n JOIN dbo.citas c ON c.observaciones='DEMO-OPERACIONES-v1:'+CONVERT(varchar(2),n.n)+' SIMULACION SIN COBRO'
WHERE n.n<=8;
INSERT dbo.boleta_detalle(id_boleta,tipo_item,descripcion,cantidad,precio_unitario,subtotal)
SELECT b.id_boleta,'SERVICIO',s.nombre,1,n.precio,n.precio
FROM @n n JOIN dbo.citas c ON c.observaciones='DEMO-OPERACIONES-v1:'+CONVERT(varchar(2),n.n)+' SIMULACION SIN COBRO'
JOIN dbo.boletas b ON b.id_cita=c.id_cita JOIN dbo.servicios s ON s.id_servicio=n.id_servicio WHERE n.n<=8;

-- Pedidos D-: la aplicacion no mueve inventario para esta modalidad.
DECLARE @productos TABLE(n int PRIMARY KEY,id_producto int,nombre nvarchar(150),precio decimal(10,2));
INSERT @productos
SELECT TOP(12) ROW_NUMBER() OVER(ORDER BY p.id_producto),p.id_producto,p.nombre,p.precio
FROM dbo.productos p WHERE p.estado=1 AND p.precio>0 AND NOT EXISTS
    (SELECT 1 FROM dbo.tienda_pedido_detalles d JOIN dbo.tienda_pedidos o ON o.id_pedido=d.id_pedido
     WHERE o.numero LIKE 'D-%' AND o.estado<>'CANCELADO' AND d.id_producto=p.id_producto)
ORDER BY p.id_producto;
IF (SELECT COUNT(*) FROM @productos)<>12 THROW 51035, N'Se requieren 12 productos sin reservas demo.', 1;
INSERT dbo.tienda_pedidos(numero,id_cliente,nombre_contacto,telefono_contacto,email_contacto,
    clave_idempotencia,huella_solicitud,huella_seguimiento,modalidad,estado,total,vence_pago_utc)
SELECT 'D-C0DE'+RIGHT('000000000000'+CONVERT(varchar(12),p.n),12),n.id_cliente,
    N'Persona Demo '+RIGHT('00'+CONVERT(varchar(2),p.n),2),'000000000',
    'demo-compartida-'+RIGHT('00'+CONVERT(varchar(2),p.n),2)+'@example.test',
    CONVERT(uniqueidentifier,'b84c1000-0000-4000-8000-'+RIGHT('000000000000'+CONVERT(varchar(12),p.n),12)),
    HASHBYTES('SHA2_256','DEMO-COMP-V1-PETICION-'+CONVERT(varchar(2),p.n)),
    HASHBYTES('SHA2_256',CONVERT(varchar(36),NEWID())+CONVERT(varchar(2),p.n)),
    'RECOJO',CASE WHEN p.n<=8 THEN 'PAGADO' ELSE 'PENDIENTE_PAGO' END,p.precio,
    DATEADD(day,30,SYSUTCDATETIME())
FROM @productos p JOIN @n n ON n.n=p.n;
INSERT dbo.tienda_pedido_detalles(id_pedido,id_producto,nombre_producto,cantidad,precio_unitario)
SELECT o.id_pedido,p.id_producto,p.nombre,1,p.precio FROM @productos p JOIN dbo.tienda_pedidos o
    ON o.numero='D-C0DE'+RIGHT('000000000000'+CONVERT(varchar(12),p.n),12);
INSERT dbo.tienda_pedido_eventos(id_pedido,estado,motivo)
SELECT o.id_pedido,'PENDIENTE_PAGO',N'SIMULACION ACADEMICA' FROM dbo.tienda_pedidos o WHERE o.numero LIKE 'D-C0DE%';
INSERT dbo.tienda_pedido_eventos(id_pedido,estado,motivo)
SELECT o.id_pedido,'PAGADO',N'SIMULACION SIN TRANSACCION' FROM dbo.tienda_pedidos o WHERE o.numero LIKE 'D-C0DE%' AND o.estado='PAGADO';
INSERT dbo.tienda_pagos(id_pedido,clave_envio,metodo,monto,comprobante_clave,referencia_yape,
    estado,enviado_utc,validado_utc,usuario_validador,observacion)
SELECT o.id_pedido,CONVERT(uniqueidentifier,'b84c2000-0000-4000-8000-'+RIGHT('000000000000'+CONVERT(varchar(12),p.n),12)),
    'YAPE',o.total,'DEMO-SIN-ARCHIVO-'+CONVERT(varchar(2),p.n),'DEMO-SIN-OPERACION-'+CONVERT(varchar(2),p.n),
    'APROBADO',SYSUTCDATETIME(),SYSUTCDATETIME(),1,N'SIMULACION ACADEMICA - NO EXISTE VOUCHER NI COBRO'
FROM @productos p JOIN dbo.tienda_pedidos o ON o.numero='D-C0DE'+RIGHT('000000000000'+CONVERT(varchar(12),p.n),12) WHERE p.n<=8;
INSERT dbo.tienda_boletas(id_pedido,numero_boleta,total)
SELECT o.id_pedido,'BD-COMP-V1-'+RIGHT('00'+CONVERT(varchar(2),p.n),2),o.total
FROM @productos p JOIN dbo.tienda_pedidos o ON o.numero='D-C0DE'+RIGHT('000000000000'+CONVERT(varchar(12),p.n),12) WHERE p.n<=8;
COMMIT TRANSACTION;
