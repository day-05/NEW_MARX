USE [YulisaSpaDB];
GO
SET NOCOUNT ON;
SELECT CONVERT(varchar(30), SERVERPROPERTY('ProductVersion')) AS version_sql;
SELECT COUNT(*) AS tablas FROM sys.tables WHERE is_ms_shipped = 0;
SELECT COUNT(*) AS relaciones FROM sys.foreign_keys;
SELECT COUNT(*) AS procedimientos FROM sys.procedures WHERE is_ms_shipped = 0;
SELECT COUNT(*) AS funciones FROM sys.objects WHERE type IN ('FN', 'TF', 'IF') AND is_ms_shipped = 0;
SELECT COUNT(*) AS servicios_activos FROM dbo.servicios WHERE estado = 1;
SELECT COUNT(*) AS productos_activos FROM dbo.productos WHERE estado = 1;
SELECT COUNT(*) AS cuentas_demo FROM dbo.usuarios WHERE (id_usuario=1 AND id_rol=1 OR id_usuario=2 AND id_rol=2) AND estado=1;
DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS, NO_INFOMSGS;
GO
