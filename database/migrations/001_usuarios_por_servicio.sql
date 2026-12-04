-- Ejecutar solo mediante scripts/preparar-permisos-demo.ps1.
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'YulisaSpaDB'
    OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero = N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email='clienta@example.test' AND dni='00000002')
    THROW 51000, N'La migración solo es válida en la instancia aislada de demostración.', 1;

BEGIN TRANSACTION;

IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name=N'yulisa_auth')
    CREATE LOGIN [yulisa_auth] WITH PASSWORD=N'$(SvcAuthPassword)', DEFAULT_DATABASE=[YulisaSpaDB], CHECK_POLICY=ON;
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name=N'yulisa_catalog')
    CREATE LOGIN [yulisa_catalog] WITH PASSWORD=N'$(SvcCatalogPassword)', DEFAULT_DATABASE=[YulisaSpaDB], CHECK_POLICY=ON;
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name=N'yulisa_legacy')
    CREATE LOGIN [yulisa_legacy] WITH PASSWORD=N'$(SvcLegacyPassword)', DEFAULT_DATABASE=[YulisaSpaDB], CHECK_POLICY=ON;

IF DATABASE_PRINCIPAL_ID(N'yulisa_auth') IS NULL CREATE USER [yulisa_auth] FOR LOGIN [yulisa_auth];
IF DATABASE_PRINCIPAL_ID(N'yulisa_catalog') IS NULL CREATE USER [yulisa_catalog] FOR LOGIN [yulisa_catalog];
IF DATABASE_PRINCIPAL_ID(N'yulisa_legacy') IS NULL CREATE USER [yulisa_legacy] FOR LOGIN [yulisa_legacy];

EXEC sys.sp_executesql N'
CREATE OR ALTER VIEW dbo.v_stock_demo_comprometido
AS SELECT d.id_producto, SUM(CONVERT(bigint,d.cantidad)) unidades
FROM dbo.tienda_pedido_detalles d JOIN dbo.tienda_pedidos p ON p.id_pedido=d.id_pedido
WHERE p.numero LIKE ''D-%'' AND p.estado <> ''CANCELADO''
GROUP BY d.id_producto;';

GRANT SELECT ON dbo.roles TO yulisa_auth;
GRANT SELECT, INSERT, UPDATE ON dbo.usuarios TO yulisa_auth;
GRANT SELECT, INSERT, UPDATE ON dbo.trabajadores TO yulisa_auth;

GRANT SELECT, INSERT, UPDATE ON dbo.servicios TO yulisa_catalog;
GRANT SELECT, INSERT, UPDATE ON dbo.productos TO yulisa_catalog;
GRANT SELECT, INSERT ON dbo.movimientos_inventario TO yulisa_catalog;
GRANT SELECT ON dbo.producto_categorias TO yulisa_catalog;
GRANT SELECT ON dbo.v_stock_demo_comprometido TO yulisa_catalog;

REVOKE SELECT, INSERT, UPDATE, DELETE ON SCHEMA::dbo FROM yulisa_legacy;
GRANT SELECT ON dbo.roles TO yulisa_legacy;
GRANT SELECT ON dbo.usuarios (id_usuario,id_rol,email,proveedor_login,estado,fecha_registro) TO yulisa_legacy;
GRANT SELECT ON dbo.trabajadores TO yulisa_legacy;
GRANT SELECT ON dbo.servicios TO yulisa_legacy;
GRANT SELECT ON dbo.productos TO yulisa_legacy;
GRANT UPDATE ON dbo.productos (stock) TO yulisa_legacy;
GRANT SELECT, INSERT ON dbo.movimientos_inventario TO yulisa_legacy;
GRANT SELECT, INSERT, UPDATE ON dbo.producto_categorias TO yulisa_legacy;

GRANT SELECT, INSERT ON dbo.clientes TO yulisa_legacy;
GRANT SELECT, UPDATE ON dbo.configuracion TO yulisa_legacy;
GRANT SELECT, INSERT, UPDATE ON dbo.citas TO yulisa_legacy;
GRANT SELECT, INSERT, UPDATE ON dbo.cita_detalle TO yulisa_legacy;
GRANT SELECT, INSERT ON dbo.consumo_productos TO yulisa_legacy;
GRANT SELECT, INSERT, UPDATE ON dbo.pagos TO yulisa_legacy;
GRANT SELECT, INSERT ON dbo.boletas TO yulisa_legacy;
GRANT SELECT, INSERT ON dbo.boleta_detalle TO yulisa_legacy;
GRANT SELECT, INSERT, UPDATE ON dbo.tienda_pedidos TO yulisa_legacy;
GRANT SELECT, INSERT ON dbo.tienda_pedido_detalles TO yulisa_legacy;
GRANT SELECT, INSERT, UPDATE ON dbo.tienda_pagos TO yulisa_legacy;
GRANT SELECT, INSERT ON dbo.tienda_pedido_eventos TO yulisa_legacy;
GRANT SELECT, INSERT, UPDATE ON dbo.tienda_boletas TO yulisa_legacy;

COMMIT TRANSACTION;
