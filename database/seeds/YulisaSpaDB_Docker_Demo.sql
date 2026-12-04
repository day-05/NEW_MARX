-- Ejecutar solo en una instancia de desarrollo NUEVA con sqlcmd -b.
USE [master]
GO
IF DB_ID(N'YulisaSpaDB') IS NOT NULL THROW 50000, 'La base ya existe; no ejecutar sobre ella.', 1;
GO
CREATE DATABASE [YulisaSpaDB];
GO
USE [YulisaSpaDB]
GO
/****** Objeto: UserDefinedTableType [dbo].[tipo_servicios_cita] Fecha de script: 3/12/2026 19:26:30 ******/
CREATE TYPE [dbo].[tipo_servicios_cita] AS TABLE(
	[id_servicio] [int] NOT NULL,
	[cantidad] [int] NOT NULL
)
GO
/****** Objeto: Table [dbo].[boleta_detalle] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[boleta_detalle](
	[id_boleta_detalle] [int] IDENTITY(1,1) NOT NULL,
	[id_boleta] [int] NOT NULL,
	[tipo_item] [varchar](30) NOT NULL,
	[descripcion] [varchar](200) NOT NULL,
	[cantidad] [int] NOT NULL,
	[precio_unitario] [decimal](10, 2) NOT NULL,
	[subtotal] [decimal](10, 2) NOT NULL,
 CONSTRAINT [PK_boleta_detalle] PRIMARY KEY CLUSTERED 
(
	[id_boleta_detalle] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[boletas] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[boletas](
	[id_boleta] [int] IDENTITY(1,1) NOT NULL,
	[id_cita] [int] NOT NULL,
	[numero_boleta] [varchar](30) NOT NULL,
	[subtotal] [decimal](10, 2) NOT NULL,
	[adelanto] [decimal](10, 2) NOT NULL,
	[total] [decimal](10, 2) NOT NULL,
	[fecha_emision] [datetime2](7) NOT NULL,
	[estado] [varchar](30) NOT NULL,
 CONSTRAINT [PK_boletas] PRIMARY KEY CLUSTERED 
(
	[id_boleta] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[cita_detalle] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[cita_detalle](
	[id_cita_detalle] [int] IDENTITY(1,1) NOT NULL,
	[id_cita] [int] NOT NULL,
	[id_servicio] [int] NOT NULL,
	[cantidad] [int] NOT NULL,
	[precio_unitario] [decimal](10, 2) NOT NULL,
	[subtotal]  AS ([cantidad]*[precio_unitario]) PERSISTED,
 CONSTRAINT [PK_cita_detalle] PRIMARY KEY CLUSTERED 
(
	[id_cita_detalle] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[citas] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[citas](
	[id_cita] [int] IDENTITY(1,1) NOT NULL,
	[id_cliente] [int] NOT NULL,
	[id_trabajador] [int] NULL,
	[fecha] [date] NOT NULL,
	[hora_inicio] [time](7) NOT NULL,
	[estado] [varchar](30) NOT NULL,
	[observaciones] [varchar](500) NULL,
	[fecha_creacion] [datetime2](7) NOT NULL,
	[hora_fin] [time](7) NULL,
 CONSTRAINT [PK_citas] PRIMARY KEY CLUSTERED 
(
	[id_cita] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[clientes] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[clientes](
	[id_cliente] [int] IDENTITY(1,1) NOT NULL,
	[id_usuario] [int] NULL,
	[dni] [char](8) NOT NULL,
	[nombres] [varchar](100) NOT NULL,
	[apellidos] [varchar](100) NOT NULL,
	[telefono] [varchar](20) NULL,
	[email] [varchar](150) NULL,
	[direccion] [varchar](200) NULL,
	[fecha_registro] [datetime2](7) NOT NULL,
 CONSTRAINT [PK_clientes] PRIMARY KEY CLUSTERED 
(
	[id_cliente] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[configuracion] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[configuracion](
	[id] [int] IDENTITY(1,1) NOT NULL,
	[nombre_salon] [varchar](100) NOT NULL,
	[logo_url] [varchar](max) NULL,
	[subtitulo_hero] [varchar](150) NULL,
	[titulo_hero] [varchar](200) NULL,
	[descripcion_hero] [varchar](max) NULL,
	[telefono] [varchar](30) NULL,
	[email] [varchar](100) NULL,
	[horario] [varchar](100) NULL,
PRIMARY KEY CLUSTERED 
(
	[id] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY] TEXTIMAGE_ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[consumo_productos] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[consumo_productos](
	[id_consumo] [int] IDENTITY(1,1) NOT NULL,
	[id_cita] [int] NOT NULL,
	[id_producto] [int] NOT NULL,
	[cantidad] [int] NOT NULL,
	[precio_unitario] [decimal](10, 2) NOT NULL,
	[subtotal]  AS ([cantidad]*[precio_unitario]) PERSISTED,
	[fecha_consumo] [datetime2](7) NOT NULL,
 CONSTRAINT [PK_consumo_productos] PRIMARY KEY CLUSTERED 
(
	[id_consumo] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[movimientos_inventario] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[movimientos_inventario](
	[id_movimiento] [int] IDENTITY(1,1) NOT NULL,
	[id_producto] [int] NOT NULL,
	[tipo_movimiento] [varchar](20) NOT NULL,
	[cantidad] [int] NOT NULL,
	[stock_anterior] [int] NOT NULL,
	[stock_nuevo] [int] NOT NULL,
	[motivo] [varchar](200) NULL,
	[id_cita] [int] NULL,
	[fecha_movimiento] [datetime2](7) NOT NULL,
	[usuario_responsable] [int] NULL,
	[id_pedido] [bigint] NULL,
 CONSTRAINT [PK_movimientos_inventario] PRIMARY KEY CLUSTERED 
(
	[id_movimiento] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[pagos] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[pagos](
	[id_pago] [int] IDENTITY(1,1) NOT NULL,
	[id_cita] [int] NOT NULL,
	[metodo_pago] [varchar](30) NOT NULL,
	[monto] [decimal](10, 2) NOT NULL,
	[voucher_url] [varchar](500) NULL,
	[estado] [varchar](30) NOT NULL,
	[fecha_pago] [datetime2](7) NOT NULL,
	[fecha_validacion] [datetime2](7) NULL,
	[usuario_validador] [int] NULL,
	[observacion] [varchar](500) NULL,
 CONSTRAINT [PK_pagos] PRIMARY KEY CLUSTERED 
(
	[id_pago] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[producto_categorias] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[producto_categorias](
	[id_categoria] [int] IDENTITY(1,1) NOT NULL,
	[nombre] [nvarchar](100) NOT NULL,
	[slug] [varchar](100) NOT NULL,
	[activa] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[id_categoria] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[productos] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[productos](
	[id_producto] [int] IDENTITY(1,1) NOT NULL,
	[nombre] [varchar](150) NOT NULL,
	[descripcion] [varchar](500) NULL,
	[precio] [decimal](10, 2) NOT NULL,
	[stock] [int] NOT NULL,
	[imagen_url] [varchar](max) NULL,
	[estado] [bit] NOT NULL,
	[fecha_registro] [datetime2](7) NOT NULL,
	[id_categoria] [int] NULL,
 CONSTRAINT [PK_productos] PRIMARY KEY CLUSTERED 
(
	[id_producto] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY] TEXTIMAGE_ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[proveedores] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[proveedores](
	[id_proveedor] [int] IDENTITY(1,1) NOT NULL,
	[nombre] [varchar](150) NOT NULL,
	[ruc] [varchar](11) NULL,
	[telefono] [varchar](20) NULL,
	[email] [varchar](150) NULL,
	[direccion] [varchar](250) NULL,
	[estado] [bit] NOT NULL,
	[fecha_registro] [datetime2](7) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[id_proveedor] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[roles] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[roles](
	[id_rol] [int] IDENTITY(1,1) NOT NULL,
	[nombre] [varchar](50) NOT NULL,
 CONSTRAINT [PK_roles] PRIMARY KEY CLUSTERED 
(
	[id_rol] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[servicios] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[servicios](
	[id_servicio] [int] IDENTITY(1,1) NOT NULL,
	[nombre] [varchar](150) NOT NULL,
	[descripcion] [varchar](500) NULL,
	[precio] [decimal](10, 2) NOT NULL,
	[duracion_minutos] [int] NOT NULL,
	[imagen_url] [varchar](500) NULL,
	[estado] [bit] NOT NULL,
	[fecha_registro] [datetime2](7) NOT NULL,
 CONSTRAINT [PK_servicios] PRIMARY KEY CLUSTERED 
(
	[id_servicio] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[tienda_boletas] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[tienda_boletas](
	[id_boleta] [bigint] IDENTITY(1,1) NOT NULL,
	[id_pedido] [bigint] NOT NULL,
	[numero_boleta] [varchar](30) NOT NULL,
	[total] [decimal](16, 2) NOT NULL,
	[estado] [varchar](10) NOT NULL,
	[emitida_utc] [datetime2](0) NOT NULL,
	[anulada_utc] [datetime2](0) NULL,
PRIMARY KEY CLUSTERED 
(
	[id_boleta] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[tienda_pagos] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[tienda_pagos](
	[id_pago] [bigint] IDENTITY(1,1) NOT NULL,
	[id_pedido] [bigint] NOT NULL,
	[clave_envio] [uniqueidentifier] NOT NULL,
	[metodo] [varchar](12) NOT NULL,
	[monto] [decimal](16, 2) NOT NULL,
	[comprobante_clave] [varchar](80) NOT NULL,
	[referencia_yape] [varchar](80) NULL,
	[estado] [varchar](12) NOT NULL,
	[enviado_utc] [datetime2](0) NOT NULL,
	[validado_utc] [datetime2](0) NULL,
	[usuario_validador] [int] NULL,
	[observacion] [nvarchar](500) NULL,
	[reembolso_utc] [datetime2](0) NULL,
	[reembolso_referencia] [varchar](80) NULL,
PRIMARY KEY CLUSTERED 
(
	[id_pago] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[tienda_pedido_detalles] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[tienda_pedido_detalles](
	[id_pedido] [bigint] NOT NULL,
	[id_producto] [int] NOT NULL,
	[nombre_producto] [nvarchar](150) NOT NULL,
	[cantidad] [int] NOT NULL,
	[precio_unitario] [decimal](10, 2) NOT NULL,
	[importe]  AS (CONVERT([decimal](16,2),[cantidad]*[precio_unitario])) PERSISTED,
PRIMARY KEY CLUSTERED 
(
	[id_pedido] ASC,
	[id_producto] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[tienda_pedido_eventos] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[tienda_pedido_eventos](
	[id_evento] [bigint] IDENTITY(1,1) NOT NULL,
	[id_pedido] [bigint] NOT NULL,
	[estado] [varchar](25) NOT NULL,
	[usuario_responsable] [int] NULL,
	[motivo] [nvarchar](300) NULL,
	[creado_utc] [datetime2](0) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[id_evento] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[tienda_pedidos] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[tienda_pedidos](
	[id_pedido] [bigint] IDENTITY(1,1) NOT NULL,
	[numero] [varchar](30) NOT NULL,
	[id_cliente] [int] NOT NULL,
	[nombre_contacto] [nvarchar](200) NOT NULL,
	[telefono_contacto] [varchar](20) NOT NULL,
	[email_contacto] [varchar](150) NULL,
	[clave_idempotencia] [uniqueidentifier] NOT NULL,
	[huella_solicitud] [binary](32) NOT NULL,
	[huella_seguimiento] [binary](32) NOT NULL,
	[modalidad] [varchar](12) NOT NULL,
	[estado] [varchar](25) NOT NULL,
	[total] [decimal](16, 2) NOT NULL,
	[vence_pago_utc] [datetime2](0) NOT NULL,
	[creado_utc] [datetime2](0) NOT NULL,
	[actualizado_utc] [datetime2](0) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[id_pedido] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[trabajadores] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[trabajadores](
	[id_trabajador] [int] IDENTITY(1,1) NOT NULL,
	[id_usuario] [int] NOT NULL,
	[dni] [char](8) NOT NULL,
	[nombres] [varchar](100) NOT NULL,
	[apellidos] [varchar](100) NOT NULL,
	[telefono] [varchar](20) NULL,
	[especialidad] [varchar](100) NULL,
	[estado] [bit] NOT NULL,
	[fecha_registro] [datetime2](7) NOT NULL,
 CONSTRAINT [PK_trabajadores] PRIMARY KEY CLUSTERED 
(
	[id_trabajador] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Objeto: Table [dbo].[usuarios] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[usuarios](
	[id_usuario] [int] IDENTITY(1,1) NOT NULL,
	[id_rol] [int] NOT NULL,
	[email] [varchar](150) NOT NULL,
	[password_hash] [varchar](255) NULL,
	[proveedor_login] [varchar](20) NOT NULL,
	[google_id] [varchar](255) NULL,
	[estado] [bit] NOT NULL,
	[fecha_registro] [datetime2](7) NOT NULL,
 CONSTRAINT [PK_usuarios] PRIMARY KEY CLUSTERED 
(
	[id_usuario] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO

GO

GO

GO

GO

GO

GO

GO

GO

GO
/****** Objeto: UserDefinedFunction [dbo].[fn_duracion_cita] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE   FUNCTION [dbo].[fn_duracion_cita]
(
    @id_cita INT
)
RETURNS INT
AS
BEGIN

    DECLARE @duracion INT;

    SELECT
        @duracion = SUM(
            cd.cantidad * s.duracion_minutos
        )
    FROM cita_detalle cd
    INNER JOIN servicios s
        ON cd.id_servicio = s.id_servicio
    WHERE cd.id_cita = @id_cita;

    RETURN ISNULL(@duracion, 0);

END;
GO
/****** Objeto: UserDefinedFunction [dbo].[fn_horario_disponible] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE   FUNCTION [dbo].[fn_horario_disponible]
(
    @id_trabajador INT,
    @fecha DATE,
    @hora_inicio TIME,
    @hora_fin TIME
)
RETURNS BIT
AS
BEGIN

    DECLARE @disponible BIT = 1;

    IF EXISTS
    (
        SELECT 1
        FROM citas
        WHERE id_trabajador = @id_trabajador
          AND fecha = @fecha
          AND estado NOT IN
          (
              'CANCELADA',
              'NO_ASISTIO'
          )
          AND hora_inicio < @hora_fin
          AND hora_fin > @hora_inicio
    )
    BEGIN
        SET @disponible = 0;
    END;

    RETURN @disponible;

END;
GO

SET IDENTITY_INSERT [dbo].[productos] ON 

INSERT [dbo].[productos] ([id_producto], [nombre], [descripcion], [precio], [stock], [imagen_url], [estado], [fecha_registro], [id_categoria]) VALUES (1, N'Aceite capilar extra', N'Aceite nutritivo para cabello', CAST(34.97 AS Decimal(10, 2)), 45, NULL, 1, CAST(N'2026-08-20T21:06:34.6535904' AS DateTime2), NULL)
INSERT [dbo].[productos] ([id_producto], [nombre], [descripcion], [precio], [stock], [imagen_url], [estado], [fecha_registro], [id_categoria]) VALUES (2, N'Esmalte rosado', N'Esmalte profesional color rosado', CAST(15.00 AS Decimal(10, 2)), 14, NULL, 1, CAST(N'2026-08-20T21:06:34.6535904' AS DateTime2), NULL)
INSERT [dbo].[productos] ([id_producto], [nombre], [descripcion], [precio], [stock], [imagen_url], [estado], [fecha_registro], [id_categoria]) VALUES (3, N'Tratamiento capilar', N'Tratamiento nutritivo para cabello', CAST(20.00 AS Decimal(10, 2)), 10, NULL, 0, CAST(N'2026-08-20T21:06:34.6535904' AS DateTime2), NULL)
INSERT [dbo].[productos] ([id_producto], [nombre], [descripcion], [precio], [stock], [imagen_url], [estado], [fecha_registro], [id_categoria]) VALUES (4, N'Mascarilla facial', N'Mascarilla facial hidratante', CAST(25.00 AS Decimal(10, 2)), 10, NULL, 1, CAST(N'2026-08-20T21:06:34.6535904' AS DateTime2), NULL)
INSERT [dbo].[productos] ([id_producto], [nombre], [descripcion], [precio], [stock], [imagen_url], [estado], [fecha_registro], [id_categoria]) VALUES (5, N'Aceite capilar', N'Aceite nutritivo para cabello', CAST(18.00 AS Decimal(10, 2)), 8, NULL, 1, CAST(N'2026-08-20T21:06:34.6535904' AS DateTime2), NULL)
INSERT [dbo].[productos] ([id_producto], [nombre], [descripcion], [precio], [stock], [imagen_url], [estado], [fecha_registro], [id_categoria]) VALUES (6, N'Shampoo Profesional', N'Shampoo para cabello tratado', CAST(35.00 AS Decimal(10, 2)), 17, NULL, 1, CAST(N'2026-09-05T19:17:31.9758413' AS DateTime2), NULL)
INSERT [dbo].[productos] ([id_producto], [nombre], [descripcion], [precio], [stock], [imagen_url], [estado], [fecha_registro], [id_categoria]) VALUES (7, N'Aceite capilar extra', N'Aceite nutritivo para cabello', CAST(25.00 AS Decimal(10, 2)), 12, NULL, 0, CAST(N'2026-09-05T20:10:16.9723730' AS DateTime2), NULL)
INSERT [dbo].[productos] ([id_producto], [nombre], [descripcion], [precio], [stock], [imagen_url], [estado], [fecha_registro], [id_categoria]) VALUES (8, N'esmalte verde', N'para uñas de pie', CAST(30.00 AS Decimal(10, 2)), 10, NULL, 1, CAST(N'2026-09-06T01:11:26.9784276' AS DateTime2), NULL)
SET IDENTITY_INSERT [dbo].[productos] OFF
GO
SET IDENTITY_INSERT [dbo].[roles] ON 

INSERT [dbo].[roles] ([id_rol], [nombre]) VALUES (1, N'Administrador')
INSERT [dbo].[roles] ([id_rol], [nombre]) VALUES (3, N'Cliente')
INSERT [dbo].[roles] ([id_rol], [nombre]) VALUES (2, N'Trabajador')
SET IDENTITY_INSERT [dbo].[roles] OFF
GO
SET IDENTITY_INSERT [dbo].[servicios] ON 

INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (1, N'Corte de cabello', N'Corte de cabello profesional', CAST(25.00 AS Decimal(10, 2)), 30, NULL, 0, CAST(N'2026-08-20T21:05:45.9225785' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (2, N'Manicure', N'Manicure profesional', CAST(30.00 AS Decimal(10, 2)), 45, NULL, 0, CAST(N'2026-08-20T21:05:45.9225785' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (3, N'Pedicure', N'Pedicure profesional', CAST(35.00 AS Decimal(10, 2)), 60, NULL, 0, CAST(N'2026-08-20T21:05:45.9225785' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (4, N'Tinte de cabello', N'Aplicación de tinte profesional', CAST(80.00 AS Decimal(10, 2)), 120, NULL, 0, CAST(N'2026-08-20T21:05:45.9225785' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (5, N'Tratamiento capilar', N'Tratamiento hidratante para cabello', CAST(100.00 AS Decimal(10, 2)), 60, NULL, 0, CAST(N'2026-08-20T21:05:45.9225785' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (1002, N'botox 22222', N'facial profesional', CAST(150.00 AS Decimal(10, 2)), 120, NULL, 0, CAST(N'2026-09-01T22:18:34.3757580' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (2002, N'cejas 555555', N'modelado de cejas', CAST(20.00 AS Decimal(10, 2)), 40, NULL, 0, CAST(N'2026-09-04T16:36:19.8387951' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (2003, N'cejas', N'modelado de cejas', CAST(50.00 AS Decimal(10, 2)), 40, NULL, 1, CAST(N'2026-09-04T17:30:40.6969088' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (2004, N'botox mujer', N'facial profesional', CAST(200.00 AS Decimal(10, 2)), 120, NULL, 0, CAST(N'2026-09-04T17:32:11.9405162' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (2005, N'botox 55555555', N'facial profesional', CAST(300.00 AS Decimal(10, 2)), 120, NULL, 0, CAST(N'2026-09-04T17:32:50.3315705' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (2006, N'botox mujer 66666666', N'facial profesional', CAST(500.00 AS Decimal(10, 2)), 120, NULL, 1, CAST(N'2026-09-04T23:17:33.3478708' AS DateTime2))
INSERT [dbo].[servicios] ([id_servicio], [nombre], [descripcion], [precio], [duracion_minutos], [imagen_url], [estado], [fecha_registro]) VALUES (3002, N'alisado', N'para cabello', CAST(250.00 AS Decimal(10, 2)), 120, NULL, 1, CAST(N'2026-09-06T19:17:05.9952623' AS DateTime2))
SET IDENTITY_INSERT [dbo].[servicios] OFF
GO

GO

GO
GO

GO

GO

GO

GO
/****** Objeto: Index [UQ_boletas_cita] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[boletas] ADD  CONSTRAINT [UQ_boletas_cita] UNIQUE NONCLUSTERED 
(
	[id_cita] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UQ_boletas_numero] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[boletas] ADD  CONSTRAINT [UQ_boletas_numero] UNIQUE NONCLUSTERED 
(
	[numero_boleta] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UQ_clientes_dni] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[clientes] ADD  CONSTRAINT [UQ_clientes_dni] UNIQUE NONCLUSTERED 
(
	[dni] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UX_movimientos_pedido_producto_tipo] Fecha de script: 3/12/2026 19:26:30 ******/
CREATE UNIQUE NONCLUSTERED INDEX [UX_movimientos_pedido_producto_tipo] ON [dbo].[movimientos_inventario]
(
	[id_pedido] ASC,
	[id_producto] ASC,
	[tipo_movimiento] ASC
)
WHERE ([id_pedido] IS NOT NULL)
WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UQ__producto__32DD1E4CA6DF1035] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[producto_categorias] ADD UNIQUE NONCLUSTERED 
(
	[slug] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UQ__producto__72AFBCC62FF850E1] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[producto_categorias] ADD UNIQUE NONCLUSTERED 
(
	[nombre] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
/****** Objeto: Index [IX_productos_categoria] Fecha de script: 3/12/2026 19:26:30 ******/
CREATE NONCLUSTERED INDEX [IX_productos_categoria] ON [dbo].[productos]
(
	[id_categoria] ASC,
	[estado] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UQ_roles_nombre] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[roles] ADD  CONSTRAINT [UQ_roles_nombre] UNIQUE NONCLUSTERED 
(
	[nombre] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
/****** Objeto: Index [UQ__tienda_b__6FF01488FE87482E] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[tienda_boletas] ADD UNIQUE NONCLUSTERED 
(
	[id_pedido] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UQ__tienda_b__89C2630895965696] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[tienda_boletas] ADD UNIQUE NONCLUSTERED 
(
	[numero_boleta] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
/****** Objeto: Index [UQ__tienda_p__08FBCD1E62E3F750] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[tienda_pagos] ADD UNIQUE NONCLUSTERED 
(
	[clave_envio] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UQ__tienda_p__68517ADBD8F6607A] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[tienda_pagos] ADD UNIQUE NONCLUSTERED 
(
	[comprobante_clave] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
/****** Objeto: Index [UX_tienda_pago_aprobado] Fecha de script: 3/12/2026 19:26:30 ******/
CREATE UNIQUE NONCLUSTERED INDEX [UX_tienda_pago_aprobado] ON [dbo].[tienda_pagos]
(
	[id_pedido] ASC
)
WHERE ([estado]='APROBADO')
WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
/****** Objeto: Index [UX_tienda_pago_pendiente] Fecha de script: 3/12/2026 19:26:30 ******/
CREATE UNIQUE NONCLUSTERED INDEX [UX_tienda_pago_pendiente] ON [dbo].[tienda_pagos]
(
	[id_pedido] ASC
)
WHERE ([estado]='PENDIENTE')
WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UX_tienda_referencia_yape] Fecha de script: 3/12/2026 19:26:30 ******/
CREATE UNIQUE NONCLUSTERED INDEX [UX_tienda_referencia_yape] ON [dbo].[tienda_pagos]
(
	[referencia_yape] ASC
)
WHERE ([estado]='APROBADO')
WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
/****** Objeto: Index [IX_tienda_eventos_pedido] Fecha de script: 3/12/2026 19:26:30 ******/
CREATE NONCLUSTERED INDEX [IX_tienda_eventos_pedido] ON [dbo].[tienda_pedido_eventos]
(
	[id_pedido] ASC,
	[id_evento] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UQ__tienda_p__FC77F2113A2AA4F4] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[tienda_pedidos] ADD UNIQUE NONCLUSTERED 
(
	[numero] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
/****** Objeto: Index [UQ__tienda_p__FDAEE898BCCA2542] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[tienda_pedidos] ADD UNIQUE NONCLUSTERED 
(
	[clave_idempotencia] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [IX_tienda_pedidos_bandeja] Fecha de script: 3/12/2026 19:26:30 ******/
CREATE NONCLUSTERED INDEX [IX_tienda_pedidos_bandeja] ON [dbo].[tienda_pedidos]
(
	[estado] ASC,
	[creado_utc] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [IX_tienda_pedidos_vencimiento] Fecha de script: 3/12/2026 19:26:30 ******/
CREATE NONCLUSTERED INDEX [IX_tienda_pedidos_vencimiento] ON [dbo].[tienda_pedidos]
(
	[estado] ASC,
	[vence_pago_utc] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UQ_trabajadores_dni] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[trabajadores] ADD  CONSTRAINT [UQ_trabajadores_dni] UNIQUE NONCLUSTERED 
(
	[dni] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
SET ANSI_PADDING ON
GO
/****** Objeto: Index [UQ_usuarios_email] Fecha de script: 3/12/2026 19:26:30 ******/
ALTER TABLE [dbo].[usuarios] ADD  CONSTRAINT [UQ_usuarios_email] UNIQUE NONCLUSTERED 
(
	[email] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
GO
ALTER TABLE [dbo].[boletas] ADD  CONSTRAINT [DF_boletas_adelanto]  DEFAULT ((0)) FOR [adelanto]
GO
ALTER TABLE [dbo].[boletas] ADD  CONSTRAINT [DF_boletas_fecha]  DEFAULT (sysdatetime()) FOR [fecha_emision]
GO
ALTER TABLE [dbo].[boletas] ADD  CONSTRAINT [DF_boletas_estado]  DEFAULT ('EMITIDA') FOR [estado]
GO
ALTER TABLE [dbo].[cita_detalle] ADD  CONSTRAINT [DF_cita_detalle_cantidad]  DEFAULT ((1)) FOR [cantidad]
GO
ALTER TABLE [dbo].[citas] ADD  CONSTRAINT [DF_citas_estado]  DEFAULT ('PENDIENTE') FOR [estado]
GO
ALTER TABLE [dbo].[citas] ADD  CONSTRAINT [DF_citas_fecha]  DEFAULT (sysdatetime()) FOR [fecha_creacion]
GO
ALTER TABLE [dbo].[clientes] ADD  CONSTRAINT [DF_clientes_fecha]  DEFAULT (sysdatetime()) FOR [fecha_registro]
GO
ALTER TABLE [dbo].[configuracion] ADD  DEFAULT ('Salón de Belleza') FOR [nombre_salon]
GO
ALTER TABLE [dbo].[configuracion] ADD  DEFAULT ('BIENVENIDA A NUESTRO SALÓN') FOR [subtitulo_hero]
GO
ALTER TABLE [dbo].[configuracion] ADD  DEFAULT ('Realza tu belleza, siéntete increíble.') FOR [titulo_hero]
GO
ALTER TABLE [dbo].[configuracion] ADD  DEFAULT ('Descubre nuestros servicios de belleza y reserva tu cita de manera rápida y sencilla.') FOR [descripcion_hero]
GO
ALTER TABLE [dbo].[configuracion] ADD  DEFAULT (NULL) FOR [telefono]
GO
ALTER TABLE [dbo].[configuracion] ADD  DEFAULT ('contacto@example.test') FOR [email]
GO
ALTER TABLE [dbo].[configuracion] ADD  DEFAULT ('Lunes - Sábado 9:00 AM - 7:00 PM') FOR [horario]
GO
ALTER TABLE [dbo].[consumo_productos] ADD  CONSTRAINT [DF_consumo_fecha]  DEFAULT (sysdatetime()) FOR [fecha_consumo]
GO
ALTER TABLE [dbo].[movimientos_inventario] ADD  CONSTRAINT [DF_movimientos_fecha]  DEFAULT (sysdatetime()) FOR [fecha_movimiento]
GO
ALTER TABLE [dbo].[pagos] ADD  CONSTRAINT [DF_pagos_estado]  DEFAULT ('PENDIENTE') FOR [estado]
GO
ALTER TABLE [dbo].[pagos] ADD  CONSTRAINT [DF_pagos_fecha]  DEFAULT (sysdatetime()) FOR [fecha_pago]
GO
ALTER TABLE [dbo].[producto_categorias] ADD  DEFAULT ((1)) FOR [activa]
GO
ALTER TABLE [dbo].[productos] ADD  CONSTRAINT [DF_productos_stock]  DEFAULT ((0)) FOR [stock]
GO
ALTER TABLE [dbo].[productos] ADD  CONSTRAINT [DF_productos_estado]  DEFAULT ((1)) FOR [estado]
GO
ALTER TABLE [dbo].[productos] ADD  CONSTRAINT [DF_productos_fecha]  DEFAULT (sysdatetime()) FOR [fecha_registro]
GO
ALTER TABLE [dbo].[proveedores] ADD  DEFAULT ((1)) FOR [estado]
GO
ALTER TABLE [dbo].[proveedores] ADD  DEFAULT (sysdatetime()) FOR [fecha_registro]
GO
ALTER TABLE [dbo].[servicios] ADD  CONSTRAINT [DF_servicios_estado]  DEFAULT ((1)) FOR [estado]
GO
ALTER TABLE [dbo].[servicios] ADD  CONSTRAINT [DF_servicios_fecha]  DEFAULT (sysdatetime()) FOR [fecha_registro]
GO
ALTER TABLE [dbo].[tienda_boletas] ADD  DEFAULT ('EMITIDA') FOR [estado]
GO
ALTER TABLE [dbo].[tienda_boletas] ADD  DEFAULT (sysutcdatetime()) FOR [emitida_utc]
GO
ALTER TABLE [dbo].[tienda_pagos] ADD  DEFAULT ('YAPE') FOR [metodo]
GO
ALTER TABLE [dbo].[tienda_pagos] ADD  DEFAULT ('PENDIENTE') FOR [estado]
GO
ALTER TABLE [dbo].[tienda_pagos] ADD  DEFAULT (sysutcdatetime()) FOR [enviado_utc]
GO
ALTER TABLE [dbo].[tienda_pedido_eventos] ADD  DEFAULT (sysutcdatetime()) FOR [creado_utc]
GO
ALTER TABLE [dbo].[tienda_pedidos] ADD  DEFAULT ('RECOJO') FOR [modalidad]
GO
ALTER TABLE [dbo].[tienda_pedidos] ADD  DEFAULT ('PENDIENTE_PAGO') FOR [estado]
GO
ALTER TABLE [dbo].[tienda_pedidos] ADD  DEFAULT (sysutcdatetime()) FOR [creado_utc]
GO
ALTER TABLE [dbo].[tienda_pedidos] ADD  DEFAULT (sysutcdatetime()) FOR [actualizado_utc]
GO
ALTER TABLE [dbo].[trabajadores] ADD  CONSTRAINT [DF_trabajadores_estado]  DEFAULT ((1)) FOR [estado]
GO
ALTER TABLE [dbo].[trabajadores] ADD  CONSTRAINT [DF_trabajadores_fecha]  DEFAULT (sysdatetime()) FOR [fecha_registro]
GO
ALTER TABLE [dbo].[usuarios] ADD  CONSTRAINT [DF_usuarios_proveedor]  DEFAULT ('LOCAL') FOR [proveedor_login]
GO
ALTER TABLE [dbo].[usuarios] ADD  CONSTRAINT [DF_usuarios_estado]  DEFAULT ((1)) FOR [estado]
GO
ALTER TABLE [dbo].[usuarios] ADD  CONSTRAINT [DF_usuarios_fecha]  DEFAULT (sysdatetime()) FOR [fecha_registro]
GO
ALTER TABLE [dbo].[boleta_detalle]  WITH CHECK ADD  CONSTRAINT [FK_boleta_detalle_boleta] FOREIGN KEY([id_boleta])
REFERENCES [dbo].[boletas] ([id_boleta])
GO
ALTER TABLE [dbo].[boleta_detalle] CHECK CONSTRAINT [FK_boleta_detalle_boleta]
GO
ALTER TABLE [dbo].[boletas]  WITH CHECK ADD  CONSTRAINT [FK_boletas_cita] FOREIGN KEY([id_cita])
REFERENCES [dbo].[citas] ([id_cita])
GO
ALTER TABLE [dbo].[boletas] CHECK CONSTRAINT [FK_boletas_cita]
GO
ALTER TABLE [dbo].[cita_detalle]  WITH CHECK ADD  CONSTRAINT [FK_cita_detalle_cita] FOREIGN KEY([id_cita])
REFERENCES [dbo].[citas] ([id_cita])
GO
ALTER TABLE [dbo].[cita_detalle] CHECK CONSTRAINT [FK_cita_detalle_cita]
GO
ALTER TABLE [dbo].[cita_detalle]  WITH CHECK ADD  CONSTRAINT [FK_cita_detalle_servicio] FOREIGN KEY([id_servicio])
REFERENCES [dbo].[servicios] ([id_servicio])
GO
ALTER TABLE [dbo].[cita_detalle] CHECK CONSTRAINT [FK_cita_detalle_servicio]
GO
ALTER TABLE [dbo].[citas]  WITH CHECK ADD  CONSTRAINT [FK_citas_cliente] FOREIGN KEY([id_cliente])
REFERENCES [dbo].[clientes] ([id_cliente])
GO
ALTER TABLE [dbo].[citas] CHECK CONSTRAINT [FK_citas_cliente]
GO
ALTER TABLE [dbo].[citas]  WITH CHECK ADD  CONSTRAINT [FK_citas_trabajador] FOREIGN KEY([id_trabajador])
REFERENCES [dbo].[trabajadores] ([id_trabajador])
GO
ALTER TABLE [dbo].[citas] CHECK CONSTRAINT [FK_citas_trabajador]
GO
ALTER TABLE [dbo].[clientes]  WITH CHECK ADD  CONSTRAINT [FK_clientes_usuario] FOREIGN KEY([id_usuario])
REFERENCES [dbo].[usuarios] ([id_usuario])
GO
ALTER TABLE [dbo].[clientes] CHECK CONSTRAINT [FK_clientes_usuario]
GO
ALTER TABLE [dbo].[consumo_productos]  WITH CHECK ADD  CONSTRAINT [FK_consumo_cita] FOREIGN KEY([id_cita])
REFERENCES [dbo].[citas] ([id_cita])
GO
ALTER TABLE [dbo].[consumo_productos] CHECK CONSTRAINT [FK_consumo_cita]
GO
ALTER TABLE [dbo].[consumo_productos]  WITH CHECK ADD  CONSTRAINT [FK_consumo_producto] FOREIGN KEY([id_producto])
REFERENCES [dbo].[productos] ([id_producto])
GO
ALTER TABLE [dbo].[consumo_productos] CHECK CONSTRAINT [FK_consumo_producto]
GO
ALTER TABLE [dbo].[movimientos_inventario]  WITH CHECK ADD  CONSTRAINT [FK_movimientos_cita] FOREIGN KEY([id_cita])
REFERENCES [dbo].[citas] ([id_cita])
GO
ALTER TABLE [dbo].[movimientos_inventario] CHECK CONSTRAINT [FK_movimientos_cita]
GO
ALTER TABLE [dbo].[movimientos_inventario]  WITH CHECK ADD  CONSTRAINT [FK_movimientos_pedido] FOREIGN KEY([id_pedido])
REFERENCES [dbo].[tienda_pedidos] ([id_pedido])
GO
ALTER TABLE [dbo].[movimientos_inventario] CHECK CONSTRAINT [FK_movimientos_pedido]
GO
ALTER TABLE [dbo].[movimientos_inventario]  WITH CHECK ADD  CONSTRAINT [FK_movimientos_producto] FOREIGN KEY([id_producto])
REFERENCES [dbo].[productos] ([id_producto])
GO
ALTER TABLE [dbo].[movimientos_inventario] CHECK CONSTRAINT [FK_movimientos_producto]
GO
ALTER TABLE [dbo].[movimientos_inventario]  WITH CHECK ADD  CONSTRAINT [FK_movimientos_usuario] FOREIGN KEY([usuario_responsable])
REFERENCES [dbo].[usuarios] ([id_usuario])
GO
ALTER TABLE [dbo].[movimientos_inventario] CHECK CONSTRAINT [FK_movimientos_usuario]
GO
ALTER TABLE [dbo].[pagos]  WITH CHECK ADD  CONSTRAINT [FK_pagos_cita] FOREIGN KEY([id_cita])
REFERENCES [dbo].[citas] ([id_cita])
GO
ALTER TABLE [dbo].[pagos] CHECK CONSTRAINT [FK_pagos_cita]
GO
ALTER TABLE [dbo].[pagos]  WITH CHECK ADD  CONSTRAINT [FK_pagos_usuario_validador] FOREIGN KEY([usuario_validador])
REFERENCES [dbo].[usuarios] ([id_usuario])
GO
ALTER TABLE [dbo].[pagos] CHECK CONSTRAINT [FK_pagos_usuario_validador]
GO
ALTER TABLE [dbo].[productos]  WITH CHECK ADD  CONSTRAINT [FK_productos_categoria] FOREIGN KEY([id_categoria])
REFERENCES [dbo].[producto_categorias] ([id_categoria])
GO
ALTER TABLE [dbo].[productos] CHECK CONSTRAINT [FK_productos_categoria]
GO
ALTER TABLE [dbo].[tienda_boletas]  WITH CHECK ADD FOREIGN KEY([id_pedido])
REFERENCES [dbo].[tienda_pedidos] ([id_pedido])
GO
ALTER TABLE [dbo].[tienda_pagos]  WITH CHECK ADD FOREIGN KEY([id_pedido])
REFERENCES [dbo].[tienda_pedidos] ([id_pedido])
GO
ALTER TABLE [dbo].[tienda_pagos]  WITH CHECK ADD FOREIGN KEY([usuario_validador])
REFERENCES [dbo].[usuarios] ([id_usuario])
GO
ALTER TABLE [dbo].[tienda_pedido_detalles]  WITH CHECK ADD FOREIGN KEY([id_pedido])
REFERENCES [dbo].[tienda_pedidos] ([id_pedido])
GO
ALTER TABLE [dbo].[tienda_pedido_detalles]  WITH CHECK ADD FOREIGN KEY([id_producto])
REFERENCES [dbo].[productos] ([id_producto])
GO
ALTER TABLE [dbo].[tienda_pedido_eventos]  WITH CHECK ADD FOREIGN KEY([id_pedido])
REFERENCES [dbo].[tienda_pedidos] ([id_pedido])
GO
ALTER TABLE [dbo].[tienda_pedido_eventos]  WITH CHECK ADD FOREIGN KEY([usuario_responsable])
REFERENCES [dbo].[usuarios] ([id_usuario])
GO
ALTER TABLE [dbo].[tienda_pedidos]  WITH CHECK ADD FOREIGN KEY([id_cliente])
REFERENCES [dbo].[clientes] ([id_cliente])
GO
ALTER TABLE [dbo].[trabajadores]  WITH CHECK ADD  CONSTRAINT [FK_trabajadores_usuario] FOREIGN KEY([id_usuario])
REFERENCES [dbo].[usuarios] ([id_usuario])
GO
ALTER TABLE [dbo].[trabajadores] CHECK CONSTRAINT [FK_trabajadores_usuario]
GO
ALTER TABLE [dbo].[usuarios]  WITH CHECK ADD  CONSTRAINT [FK_usuarios_roles] FOREIGN KEY([id_rol])
REFERENCES [dbo].[roles] ([id_rol])
GO
ALTER TABLE [dbo].[usuarios] CHECK CONSTRAINT [FK_usuarios_roles]
GO
ALTER TABLE [dbo].[boleta_detalle]  WITH CHECK ADD  CONSTRAINT [CK_boleta_detalle_cantidad] CHECK  (([cantidad]>(0)))
GO
ALTER TABLE [dbo].[boleta_detalle] CHECK CONSTRAINT [CK_boleta_detalle_cantidad]
GO
ALTER TABLE [dbo].[boleta_detalle]  WITH CHECK ADD  CONSTRAINT [CK_boleta_detalle_precio] CHECK  (([precio_unitario]>=(0)))
GO
ALTER TABLE [dbo].[boleta_detalle] CHECK CONSTRAINT [CK_boleta_detalle_precio]
GO
ALTER TABLE [dbo].[boleta_detalle]  WITH CHECK ADD  CONSTRAINT [CK_boleta_detalle_subtotal] CHECK  (([subtotal]>=(0)))
GO
ALTER TABLE [dbo].[boleta_detalle] CHECK CONSTRAINT [CK_boleta_detalle_subtotal]
GO
ALTER TABLE [dbo].[boleta_detalle]  WITH CHECK ADD  CONSTRAINT [CK_boleta_detalle_tipo] CHECK  (([tipo_item]='PRODUCTO' OR [tipo_item]='SERVICIO'))
GO
ALTER TABLE [dbo].[boleta_detalle] CHECK CONSTRAINT [CK_boleta_detalle_tipo]
GO
ALTER TABLE [dbo].[boletas]  WITH CHECK ADD  CONSTRAINT [CK_boletas_adelanto] CHECK  (([adelanto]>=(0)))
GO
ALTER TABLE [dbo].[boletas] CHECK CONSTRAINT [CK_boletas_adelanto]
GO
ALTER TABLE [dbo].[boletas]  WITH CHECK ADD  CONSTRAINT [CK_boletas_subtotal] CHECK  (([subtotal]>=(0)))
GO
ALTER TABLE [dbo].[boletas] CHECK CONSTRAINT [CK_boletas_subtotal]
GO
ALTER TABLE [dbo].[boletas]  WITH CHECK ADD  CONSTRAINT [CK_boletas_total] CHECK  (([total]>=(0)))
GO
ALTER TABLE [dbo].[boletas] CHECK CONSTRAINT [CK_boletas_total]
GO
ALTER TABLE [dbo].[cita_detalle]  WITH CHECK ADD  CONSTRAINT [CK_cita_detalle_cantidad] CHECK  (([cantidad]>(0)))
GO
ALTER TABLE [dbo].[cita_detalle] CHECK CONSTRAINT [CK_cita_detalle_cantidad]
GO
ALTER TABLE [dbo].[cita_detalle]  WITH CHECK ADD  CONSTRAINT [CK_cita_detalle_precio] CHECK  (([precio_unitario]>=(0)))
GO
ALTER TABLE [dbo].[cita_detalle] CHECK CONSTRAINT [CK_cita_detalle_precio]
GO
ALTER TABLE [dbo].[citas]  WITH CHECK ADD  CONSTRAINT [CK_citas_estado] CHECK  (([estado]='CANCELADA' OR [estado]='ATENDIDA' OR [estado]='CONFIRMADA' OR [estado]='PENDIENTE'))
GO
ALTER TABLE [dbo].[citas] CHECK CONSTRAINT [CK_citas_estado]
GO
ALTER TABLE [dbo].[consumo_productos]  WITH CHECK ADD  CONSTRAINT [CK_consumo_cantidad] CHECK  (([cantidad]>(0)))
GO
ALTER TABLE [dbo].[consumo_productos] CHECK CONSTRAINT [CK_consumo_cantidad]
GO
ALTER TABLE [dbo].[consumo_productos]  WITH CHECK ADD  CONSTRAINT [CK_consumo_precio] CHECK  (([precio_unitario]>=(0)))
GO
ALTER TABLE [dbo].[consumo_productos] CHECK CONSTRAINT [CK_consumo_precio]
GO
ALTER TABLE [dbo].[movimientos_inventario]  WITH CHECK ADD  CONSTRAINT [CK_movimientos_cantidad] CHECK  (([cantidad]>(0)))
GO
ALTER TABLE [dbo].[movimientos_inventario] CHECK CONSTRAINT [CK_movimientos_cantidad]
GO
ALTER TABLE [dbo].[movimientos_inventario]  WITH CHECK ADD  CONSTRAINT [CK_movimientos_origen_pedido] CHECK  (([id_pedido] IS NULL OR [id_cita] IS NULL AND ([tipo_movimiento]='SALIDA' OR [tipo_movimiento]='ENTRADA')))
GO
ALTER TABLE [dbo].[movimientos_inventario] CHECK CONSTRAINT [CK_movimientos_origen_pedido]
GO
ALTER TABLE [dbo].[movimientos_inventario]  WITH CHECK ADD  CONSTRAINT [CK_movimientos_stock_anterior] CHECK  (([stock_anterior]>=(0)))
GO
ALTER TABLE [dbo].[movimientos_inventario] CHECK CONSTRAINT [CK_movimientos_stock_anterior]
GO
ALTER TABLE [dbo].[movimientos_inventario]  WITH CHECK ADD  CONSTRAINT [CK_movimientos_stock_nuevo] CHECK  (([stock_nuevo]>=(0)))
GO
ALTER TABLE [dbo].[movimientos_inventario] CHECK CONSTRAINT [CK_movimientos_stock_nuevo]
GO
ALTER TABLE [dbo].[movimientos_inventario]  WITH CHECK ADD  CONSTRAINT [CK_movimientos_tipo] CHECK  (([tipo_movimiento]='AJUSTE' OR [tipo_movimiento]='SALIDA' OR [tipo_movimiento]='ENTRADA'))
GO
ALTER TABLE [dbo].[movimientos_inventario] CHECK CONSTRAINT [CK_movimientos_tipo]
GO
ALTER TABLE [dbo].[pagos]  WITH CHECK ADD  CONSTRAINT [CK_pagos_estado] CHECK  (([estado]='RECHAZADO' OR [estado]='APROBADO' OR [estado]='PENDIENTE'))
GO
ALTER TABLE [dbo].[pagos] CHECK CONSTRAINT [CK_pagos_estado]
GO
ALTER TABLE [dbo].[pagos]  WITH CHECK ADD  CONSTRAINT [CK_pagos_metodo] CHECK  (([metodo_pago]='OTRO' OR [metodo_pago]='TRANSFERENCIA' OR [metodo_pago]='EFECTIVO' OR [metodo_pago]='YAPE'))
GO
ALTER TABLE [dbo].[pagos] CHECK CONSTRAINT [CK_pagos_metodo]
GO
ALTER TABLE [dbo].[pagos]  WITH CHECK ADD  CONSTRAINT [CK_pagos_monto] CHECK  (([monto]>(0)))
GO
ALTER TABLE [dbo].[pagos] CHECK CONSTRAINT [CK_pagos_monto]
GO
ALTER TABLE [dbo].[productos]  WITH CHECK ADD  CONSTRAINT [CK_productos_precio] CHECK  (([precio]>=(0)))
GO
ALTER TABLE [dbo].[productos] CHECK CONSTRAINT [CK_productos_precio]
GO
ALTER TABLE [dbo].[productos]  WITH CHECK ADD  CONSTRAINT [CK_productos_stock] CHECK  (([stock]>=(0)))
GO
ALTER TABLE [dbo].[productos] CHECK CONSTRAINT [CK_productos_stock]
GO
ALTER TABLE [dbo].[servicios]  WITH CHECK ADD  CONSTRAINT [CK_servicios_duracion] CHECK  (([duracion_minutos]>(0)))
GO
ALTER TABLE [dbo].[servicios] CHECK CONSTRAINT [CK_servicios_duracion]
GO
ALTER TABLE [dbo].[servicios]  WITH CHECK ADD  CONSTRAINT [CK_servicios_precio] CHECK  (([precio]>=(0)))
GO
ALTER TABLE [dbo].[servicios] CHECK CONSTRAINT [CK_servicios_precio]
GO
ALTER TABLE [dbo].[tienda_boletas]  WITH CHECK ADD CHECK  (([estado]='ANULADA' OR [estado]='EMITIDA'))
GO
ALTER TABLE [dbo].[tienda_boletas]  WITH CHECK ADD CHECK  (([total]>(0)))
GO
ALTER TABLE [dbo].[tienda_boletas]  WITH CHECK ADD  CONSTRAINT [CK_tienda_boletas_anulacion] CHECK  (([estado]='EMITIDA' AND [anulada_utc] IS NULL OR [estado]='ANULADA' AND [anulada_utc] IS NOT NULL))
GO
ALTER TABLE [dbo].[tienda_boletas] CHECK CONSTRAINT [CK_tienda_boletas_anulacion]
GO
ALTER TABLE [dbo].[tienda_pagos]  WITH CHECK ADD CHECK  (([estado]='RECHAZADO' OR [estado]='APROBADO' OR [estado]='PENDIENTE'))
GO
ALTER TABLE [dbo].[tienda_pagos]  WITH CHECK ADD CHECK  (([metodo]='YAPE'))
GO
ALTER TABLE [dbo].[tienda_pagos]  WITH CHECK ADD CHECK  (([monto]>(0)))
GO
ALTER TABLE [dbo].[tienda_pagos]  WITH CHECK ADD  CONSTRAINT [CK_tienda_pagos_reembolso] CHECK  (([reembolso_utc] IS NULL AND [reembolso_referencia] IS NULL OR [estado]='APROBADO' AND [reembolso_utc] IS NOT NULL AND [reembolso_referencia] IS NOT NULL))
GO
ALTER TABLE [dbo].[tienda_pagos] CHECK CONSTRAINT [CK_tienda_pagos_reembolso]
GO
ALTER TABLE [dbo].[tienda_pagos]  WITH CHECK ADD  CONSTRAINT [CK_tienda_pagos_revision] CHECK  (([estado]='PENDIENTE' AND [validado_utc] IS NULL AND [usuario_validador] IS NULL OR [estado]='RECHAZADO' AND [validado_utc] IS NOT NULL AND [usuario_validador] IS NOT NULL OR [estado]='APROBADO' AND [validado_utc] IS NOT NULL AND [usuario_validador] IS NOT NULL AND [referencia_yape] IS NOT NULL))
GO
ALTER TABLE [dbo].[tienda_pagos] CHECK CONSTRAINT [CK_tienda_pagos_revision]
GO
ALTER TABLE [dbo].[tienda_pedido_detalles]  WITH CHECK ADD CHECK  (([cantidad]>=(1) AND [cantidad]<=(99)))
GO
ALTER TABLE [dbo].[tienda_pedido_detalles]  WITH CHECK ADD CHECK  (([precio_unitario]>(0)))
GO
ALTER TABLE [dbo].[tienda_pedido_eventos]  WITH CHECK ADD CHECK  (([estado]='CANCELADO' OR [estado]='ENTREGADO' OR [estado]='LISTO_RECOJO' OR [estado]='PAGADO' OR [estado]='PENDIENTE_VALIDACION' OR [estado]='PENDIENTE_PAGO'))
GO
ALTER TABLE [dbo].[tienda_pedidos]  WITH CHECK ADD CHECK  (([estado]='CANCELADO' OR [estado]='ENTREGADO' OR [estado]='LISTO_RECOJO' OR [estado]='PAGADO' OR [estado]='PENDIENTE_VALIDACION' OR [estado]='PENDIENTE_PAGO'))
GO
ALTER TABLE [dbo].[tienda_pedidos]  WITH CHECK ADD CHECK  (([modalidad]='RECOJO'))
GO
ALTER TABLE [dbo].[tienda_pedidos]  WITH CHECK ADD CHECK  (([total]>(0)))
GO
/****** Objeto: StoredProcedure [dbo].[sp_calcular_hora_fin] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE   PROCEDURE [dbo].[sp_calcular_hora_fin]
(
    @id_cita INT
)
AS
BEGIN

    SET NOCOUNT ON;

    DECLARE @hora_inicio TIME;
    DECLARE @duracion INT;
    DECLARE @hora_fin TIME;

    SELECT
        @hora_inicio = hora_inicio
    FROM citas
    WHERE id_cita = @id_cita;

    IF @hora_inicio IS NULL
    BEGIN
        THROW 50010, 'La cita no existe.', 1;
    END;

    SET @duracion = dbo.fn_duracion_cita(@id_cita);

    IF @duracion <= 0
    BEGIN
        THROW 50011, 'La cita no tiene servicios asociados.', 1;
    END;

    SET @hora_fin =
        CAST(
            DATEADD(
                MINUTE,
                @duracion,
                CAST(@hora_inicio AS DATETIME)
            )
            AS TIME
        );

    UPDATE citas
    SET hora_fin = @hora_fin
    WHERE id_cita = @id_cita;

    SELECT
        @id_cita AS id_cita,
        @hora_inicio AS hora_inicio,
        @duracion AS duracion_minutos,
        @hora_fin AS hora_fin;

END;
GO
/****** Objeto: StoredProcedure [dbo].[sp_consultar_disponibilidad] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO

CREATE   PROCEDURE [dbo].[sp_consultar_disponibilidad]
(
    @fecha DATE,
    @id_servicio INT,
    @id_trabajador INT = NULL
)
AS
BEGIN

    SET NOCOUNT ON;

    DECLARE @duracion INT;

    --------------------------------------------------
    -- 1. VERIFICAR SERVICIO
    --------------------------------------------------

    SELECT
        @duracion = duracion_minutos
    FROM servicios
    WHERE id_servicio = @id_servicio;

    IF @duracion IS NULL
    BEGIN
        THROW 50030, 'El servicio no existe.', 1;
    END;

    --------------------------------------------------
    -- 2. GENERAR HORARIOS
    --------------------------------------------------

    ;WITH Horarios AS
    (
        SELECT CAST('09:00' AS TIME) AS hora_inicio

        UNION ALL

        SELECT
            DATEADD(MINUTE, 30, hora_inicio)
        FROM Horarios
        WHERE hora_inicio < '18:00'
    )

    SELECT
        @fecha AS fecha,

        h.hora_inicio,

        CAST
        (
            DATEADD
            (
                MINUTE,
                @duracion,
                CAST(h.hora_inicio AS DATETIME)
            )
            AS TIME
        ) AS hora_fin,

        CASE

            WHEN
                @id_trabajador IS NULL
            THEN

                CASE
                    WHEN EXISTS
                    (
                        SELECT 1
                        FROM trabajadores t
                        WHERE NOT EXISTS
                        (
                            SELECT 1
                            FROM citas c
                            WHERE c.id_trabajador = t.id_trabajador
                              AND c.fecha = @fecha
                              AND c.estado NOT IN
                              (
                                  'CANCELADA',
                                  'NO_ASISTIO'
                              )
                              AND c.hora_inicio <
                                  CAST
                                  (
                                      DATEADD
                                      (
                                          MINUTE,
                                          @duracion,
                                          CAST(h.hora_inicio AS DATETIME)
                                      )
                                      AS TIME
                                  )
                              AND c.hora_fin > h.hora_inicio
                        )
                    )
                    THEN 'DISPONIBLE'
                    ELSE 'NO_DISPONIBLE'
                END

            ELSE

                CASE
                    WHEN dbo.fn_horario_disponible
                    (
                        @id_trabajador,
                        @fecha,
                        h.hora_inicio,

                        CAST
                        (
                            DATEADD
                            (
                                MINUTE,
                                @duracion,
                                CAST(h.hora_inicio AS DATETIME)
                            )
                            AS TIME
                        )

                    ) = 1
                    THEN 'DISPONIBLE'

                    ELSE 'NO_DISPONIBLE'

                END

        END AS estado

    FROM Horarios h

    WHERE
        DATEADD
        (
            MINUTE,
            @duracion,
            CAST(h.hora_inicio AS DATETIME)
        ) <= CAST('19:00' AS DATETIME)

    ORDER BY h.hora_inicio

    OPTION (MAXRECURSION 100);

END;
GO
/****** Objeto: StoredProcedure [dbo].[sp_consumir_producto] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE   PROCEDURE [dbo].[sp_consumir_producto]
(
    @id_producto INT,
    @cantidad INT,
    @id_cita INT,
    @usuario_responsable INT
)
AS
BEGIN

    SET NOCOUNT ON;

    BEGIN TRY

        BEGIN TRANSACTION;

        DECLARE @stock_anterior INT;
        DECLARE @stock_nuevo INT;
        DECLARE @precio DECIMAL(10,2);

        SELECT
            @stock_anterior = stock,
            @precio = precio
        FROM productos WITH (UPDLOCK, HOLDLOCK)
        WHERE id_producto = @id_producto;

        IF @stock_anterior IS NULL
        BEGIN
            THROW 50003, 'El producto no existe.', 1;
        END;

        IF @cantidad <= 0
        BEGIN
            THROW 50004, 'La cantidad debe ser mayor que cero.', 1;
        END;

        IF @stock_anterior < @cantidad
        BEGIN
            THROW 50005, 'Stock insuficiente para realizar el consumo.', 1;
        END;

        SET @stock_nuevo = @stock_anterior - @cantidad;

        INSERT INTO consumo_productos
        (
            id_cita,
            id_producto,
            cantidad,
            precio_unitario
        )
        VALUES
        (
            @id_cita,
            @id_producto,
            @cantidad,
            @precio
        );

        UPDATE productos
        SET stock = @stock_nuevo
        WHERE id_producto = @id_producto;

        INSERT INTO movimientos_inventario
        (
            id_producto,
            tipo_movimiento,
            cantidad,
            stock_anterior,
            stock_nuevo,
            motivo,
            id_cita,
            usuario_responsable
        )
        VALUES
        (
            @id_producto,
            'SALIDA',
            @cantidad,
            @stock_anterior,
            @stock_nuevo,
            'Producto utilizado durante atención',
            @id_cita,
            @usuario_responsable
        );

        COMMIT TRANSACTION;

        SELECT
            'OK' AS resultado,
            @stock_anterior AS stock_anterior,
            @stock_nuevo AS stock_nuevo;

    END TRY

    BEGIN CATCH

        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;

    END CATCH

END;
GO
/****** Objeto: StoredProcedure [dbo].[sp_crear_cita] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE   PROCEDURE [dbo].[sp_crear_cita]
(
    @id_cliente INT,
    @id_trabajador INT,
    @fecha DATE,
    @hora_inicio TIME,
    @observaciones VARCHAR(500) = NULL,
    @servicios tipo_servicios_cita READONLY
)
AS
BEGIN

    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY

        BEGIN TRANSACTION;

        DECLARE @id_cita INT;
        DECLARE @duracion INT;
        DECLARE @hora_fin TIME;

        --------------------------------------------------
        -- 1. VALIDAR CLIENTE
        --------------------------------------------------

        IF NOT EXISTS
        (
            SELECT 1
            FROM clientes
            WHERE id_cliente = @id_cliente
        )
        BEGIN
            THROW 50020, 'El cliente no existe.', 1;
        END;

        --------------------------------------------------
        -- 2. VALIDAR TRABAJADOR
        --------------------------------------------------

        IF NOT EXISTS
        (
            SELECT 1
            FROM trabajadores
            WHERE id_trabajador = @id_trabajador
        )
        BEGIN
            THROW 50021, 'El trabajador no existe.', 1;
        END;

        --------------------------------------------------
        -- 3. VALIDAR SERVICIOS
        --------------------------------------------------

        IF NOT EXISTS
        (
            SELECT 1
            FROM @servicios
        )
        BEGIN
            THROW 50022, 'Debe seleccionar al menos un servicio.', 1;
        END;

        --------------------------------------------------
        -- 4. VALIDAR QUE LOS SERVICIOS EXISTAN
        --------------------------------------------------

        IF EXISTS
        (
            SELECT s.id_servicio
            FROM @servicios s
            LEFT JOIN servicios srv
                ON s.id_servicio = srv.id_servicio
            WHERE srv.id_servicio IS NULL
        )
        BEGIN
            THROW 50023, 'Uno o más servicios no existen.', 1;
        END;

        --------------------------------------------------
        -- 5. VALIDAR CANTIDADES
        --------------------------------------------------

        IF EXISTS
        (
            SELECT 1
            FROM @servicios
            WHERE cantidad <= 0
        )
        BEGIN
            THROW 50024, 'La cantidad del servicio debe ser mayor que cero.', 1;
        END;

        --------------------------------------------------
        -- 6. CALCULAR DURACIÓN
        --------------------------------------------------

        SELECT
            @duracion =
                SUM(
                    s.cantidad * srv.duracion_minutos
                )
        FROM @servicios s
        INNER JOIN servicios srv
            ON s.id_servicio = srv.id_servicio;

        IF @duracion <= 0
        BEGIN
            THROW 50025, 'La duración de la cita no es válida.', 1;
        END;

        --------------------------------------------------
        -- 7. CALCULAR HORA FINAL
        --------------------------------------------------

        SET @hora_fin =
            CAST
            (
                DATEADD
                (
                    MINUTE,
                    @duracion,
                    CAST(@hora_inicio AS DATETIME)
                )
                AS TIME
            );

        --------------------------------------------------
        -- 8. COMPROBAR DISPONIBILIDAD
        --------------------------------------------------

        IF dbo.fn_horario_disponible
        (
            @id_trabajador,
            @fecha,
            @hora_inicio,
            @hora_fin
        ) = 0
        BEGIN
            THROW 50026, 'El trabajador no está disponible en ese horario.', 1;
        END;

        --------------------------------------------------
        -- 9. CREAR CITA
        --------------------------------------------------

        INSERT INTO citas
        (
            id_cliente,
            id_trabajador,
            fecha,
            hora_inicio,
            hora_fin,
            estado,
            observaciones
        )
        VALUES
        (
            @id_cliente,
            @id_trabajador,
            @fecha,
            @hora_inicio,
            @hora_fin,
            'PENDIENTE',
            @observaciones
        );

        SET @id_cita = SCOPE_IDENTITY();

        --------------------------------------------------
        -- 10. INSERTAR SERVICIOS
        --------------------------------------------------

        INSERT INTO cita_detalle
        (
            id_cita,
            id_servicio,
            cantidad,
            precio_unitario
        )
        SELECT
            @id_cita,
            s.id_servicio,
            s.cantidad,
            srv.precio
        FROM @servicios s
        INNER JOIN servicios srv
            ON s.id_servicio = srv.id_servicio;

        --------------------------------------------------
        -- 11. CONFIRMAR TRANSACCIÓN
        --------------------------------------------------

        COMMIT TRANSACTION;

        --------------------------------------------------
        -- 12. DEVOLVER RESULTADO
        --------------------------------------------------

        SELECT
            @id_cita AS id_cita,
            @id_cliente AS id_cliente,
            @id_trabajador AS id_trabajador,
            @fecha AS fecha,
            @hora_inicio AS hora_inicio,
            @hora_fin AS hora_fin,
            @duracion AS duracion_minutos,
            'PENDIENTE' AS estado;

    END TRY

    BEGIN CATCH

        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;

    END CATCH

END;
GO
/****** Objeto: StoredProcedure [dbo].[sp_ingresar_stock] Fecha de script: 3/12/2026 19:26:30 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO

CREATE   PROCEDURE [dbo].[sp_ingresar_stock]
(
    @id_producto INT,
    @cantidad INT,
    @motivo VARCHAR(200),
    @usuario_responsable INT
)
AS
BEGIN

    SET NOCOUNT ON;

    BEGIN TRY

        BEGIN TRANSACTION;

        DECLARE @stock_anterior INT;
        DECLARE @stock_nuevo INT;

        SELECT @stock_anterior = stock
        FROM productos
        WHERE id_producto = @id_producto;

        IF @stock_anterior IS NULL
        BEGIN
            THROW 50001, 'El producto no existe.', 1;
        END;

        IF @cantidad <= 0
        BEGIN
            THROW 50002, 'La cantidad debe ser mayor que cero.', 1;
        END;

        SET @stock_nuevo = @stock_anterior + @cantidad;

        UPDATE productos
        SET stock = @stock_nuevo
        WHERE id_producto = @id_producto;

        INSERT INTO movimientos_inventario
        (
            id_producto,
            tipo_movimiento,
            cantidad,
            stock_anterior,
            stock_nuevo,
            motivo,
            usuario_responsable
        )
        VALUES
        (
            @id_producto,
            'ENTRADA',
            @cantidad,
            @stock_anterior,
            @stock_nuevo,
            @motivo,
            @usuario_responsable
        );

        COMMIT TRANSACTION;

        SELECT
            'OK' AS resultado,
            @stock_anterior AS stock_anterior,
            @stock_nuevo AS stock_nuevo;

    END TRY

    BEGIN CATCH

        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;

    END CATCH

END;
GO

-- Datos ficticios de desarrollo. Cambiar la clave antes de cualquier despliegue.
USE [YulisaSpaDB]
GO
INSERT dbo.usuarios (id_rol,email,password_hash,proveedor_login,google_id,estado,fecha_registro) VALUES
(1,'admin@example.test','$2b$10$E/fZdzxtKLoV.XfCeQwRQOJ6qS2DcmXfS6JSEHFfxDOfx5sKrjG8e','LOCAL',NULL,1,SYSDATETIME()),
(2,'trabajadora@example.test','$2b$10$E/fZdzxtKLoV.XfCeQwRQOJ6qS2DcmXfS6JSEHFfxDOfx5sKrjG8e','LOCAL',NULL,1,SYSDATETIME());
INSERT dbo.trabajadores (id_usuario,dni,nombres,apellidos,telefono,especialidad,estado,fecha_registro)
SELECT id_usuario,'00000001','Trabajadora','Demo',NULL,'Manicure y Pedicure',1,SYSDATETIME() FROM dbo.usuarios WHERE email='trabajadora@example.test';
INSERT dbo.clientes (dni,nombres,apellidos,telefono,email,direccion,fecha_registro)
VALUES ('00000002','Clienta','Demo',NULL,'clienta@example.test',NULL,SYSDATETIME());
INSERT dbo.configuracion (nombre_salon,subtitulo_hero,titulo_hero,descripcion_hero,horario)
VALUES ('Yulisa Spa','Estudio de belleza','Yulisa Spa','Entorno de desarrollo','09:00 - 19:00');
GO
