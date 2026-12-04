-- Tres pedidos ficticios adicionales; solo para la base demo aislada.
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
    THROW 51060, N'Solo se permite en la base de demostracion aislada.', 1;

DECLARE @cliente int=(SELECT id_cliente FROM dbo.clientes
    WHERE email='demo-compartida-01@example.test' AND dni='00010001');
IF @cliente IS NULL THROW 51061, N'Primero carga clientes-agenda-compartidos-demo.sql.', 1;

SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
BEGIN TRANSACTION;

IF (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE 'D-C0DF%')=3
BEGIN
    COMMIT TRANSACTION;
    RETURN;
END;
IF EXISTS (SELECT 1 FROM dbo.tienda_pedidos WHERE numero LIKE 'D-C0DF%')
    THROW 51062, N'La carga adicional existe parcialmente; revisar antes de repetir.', 1;

DECLARE @productos TABLE(n int PRIMARY KEY,id_producto int,nombre nvarchar(150),precio decimal(10,2));
INSERT @productos
SELECT TOP(3) ROW_NUMBER() OVER(ORDER BY p.id_producto),p.id_producto,p.nombre,p.precio
FROM dbo.productos p WHERE p.estado=1 AND p.precio>0 AND NOT EXISTS
    (SELECT 1 FROM dbo.tienda_pedido_detalles d JOIN dbo.tienda_pedidos o ON o.id_pedido=d.id_pedido
     WHERE o.numero LIKE 'D-%' AND o.estado<>'CANCELADO' AND d.id_producto=p.id_producto)
ORDER BY p.id_producto;
IF (SELECT COUNT(*) FROM @productos)<>3 THROW 51063, N'Se requieren 3 productos sin reservas demo.', 1;

INSERT dbo.tienda_pedidos(numero,id_cliente,nombre_contacto,telefono_contacto,email_contacto,
    clave_idempotencia,huella_solicitud,huella_seguimiento,modalidad,estado,total,vence_pago_utc)
SELECT 'D-C0DF'+RIGHT('000000000000'+CONVERT(varchar(12),p.n),12),@cliente,
    N'Persona Demo adicional '+CONVERT(varchar(1),p.n),'000000000',
    'demo-adicional-'+CONVERT(varchar(1),p.n)+'@example.test',
    CONVERT(uniqueidentifier,'b84c3000-0000-4000-8000-'+RIGHT('000000000000'+CONVERT(varchar(12),p.n),12)),
    HASHBYTES('SHA2_256','DEMO-ADICIONAL-V1-PETICION-'+CONVERT(varchar(1),p.n)),
    HASHBYTES('SHA2_256',CONVERT(varchar(36),NEWID())+CONVERT(varchar(1),p.n)),
    'RECOJO','PENDIENTE_PAGO',p.precio,DATEADD(day,30,SYSUTCDATETIME())
FROM @productos p;

INSERT dbo.tienda_pedido_detalles(id_pedido,id_producto,nombre_producto,cantidad,precio_unitario)
SELECT o.id_pedido,p.id_producto,p.nombre,1,p.precio FROM @productos p JOIN dbo.tienda_pedidos o
    ON o.numero='D-C0DF'+RIGHT('000000000000'+CONVERT(varchar(12),p.n),12);

INSERT dbo.tienda_pedido_eventos(id_pedido,estado,motivo)
SELECT o.id_pedido,'PENDIENTE_PAGO',N'SIMULACION ACADEMICA'
FROM dbo.tienda_pedidos o WHERE o.numero LIKE 'D-C0DF%';

IF (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE 'D-C0DF%')<>3
    OR EXISTS (SELECT 1 FROM dbo.tienda_pagos v JOIN dbo.tienda_pedidos o ON o.id_pedido=v.id_pedido
        WHERE o.numero LIKE 'D-C0DF%')
    OR EXISTS (SELECT 1 FROM dbo.movimientos_inventario m JOIN dbo.tienda_pedidos o ON o.id_pedido=m.id_pedido
        WHERE o.numero LIKE 'D-C0DF%')
    THROW 51064, N'Pedidos adicionales incoherentes.', 1;

COMMIT TRANSACTION;
