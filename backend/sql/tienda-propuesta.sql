-- Propuesta. Revisar y autorizar antes de ejecutar.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

IF DB_NAME() <> N'YulisaSpaDB'
    THROW 51000, N'Esta migración requiere YulisaSpaDB.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    CREATE TABLE dbo.producto_categorias (
        id_categoria int IDENTITY(1,1) PRIMARY KEY,
        nombre nvarchar(100) NOT NULL UNIQUE,
        slug varchar(100) NOT NULL UNIQUE,
        activa bit NOT NULL DEFAULT 1
    );

    ALTER TABLE dbo.productos ADD id_categoria int NULL
        CONSTRAINT FK_productos_categoria REFERENCES dbo.producto_categorias(id_categoria);
    EXEC sys.sp_executesql N'CREATE INDEX IX_productos_categoria ON dbo.productos(id_categoria, estado);';

    CREATE TABLE dbo.tienda_pedidos (
        id_pedido bigint IDENTITY(1,1) PRIMARY KEY,
        numero varchar(30) NOT NULL UNIQUE,
        id_cliente int NOT NULL REFERENCES dbo.clientes(id_cliente),
        -- Contacto declarado en esta compra; no altera los datos de un cliente existente.
        nombre_contacto nvarchar(200) NOT NULL,
        telefono_contacto varchar(20) NOT NULL,
        email_contacto varchar(150) NULL,
        clave_idempotencia uniqueidentifier NOT NULL UNIQUE,
        huella_solicitud binary(32) NOT NULL,
        huella_seguimiento binary(32) NOT NULL,
        modalidad varchar(12) NOT NULL DEFAULT 'RECOJO' CHECK (modalidad = 'RECOJO'),
        estado varchar(25) NOT NULL DEFAULT 'PENDIENTE_PAGO'
            CHECK (estado IN ('PENDIENTE_PAGO','PENDIENTE_VALIDACION','PAGADO','LISTO_RECOJO','ENTREGADO','CANCELADO')),
        total decimal(16,2) NOT NULL CHECK (total > 0),
        vence_pago_utc datetime2(0) NOT NULL,
        creado_utc datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        actualizado_utc datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_tienda_pedidos_bandeja ON dbo.tienda_pedidos(estado, creado_utc);
    CREATE INDEX IX_tienda_pedidos_vencimiento ON dbo.tienda_pedidos(estado, vence_pago_utc);

    CREATE TABLE dbo.tienda_pedido_detalles (
        id_pedido bigint NOT NULL REFERENCES dbo.tienda_pedidos(id_pedido),
        id_producto int NOT NULL REFERENCES dbo.productos(id_producto),
        nombre_producto nvarchar(150) NOT NULL,
        cantidad int NOT NULL CHECK (cantidad BETWEEN 1 AND 99),
        precio_unitario decimal(10,2) NOT NULL CHECK (precio_unitario > 0),
        importe AS CONVERT(decimal(16,2), cantidad * precio_unitario) PERSISTED,
        PRIMARY KEY (id_pedido, id_producto)
    );

    CREATE TABLE dbo.tienda_pagos (
        id_pago bigint IDENTITY(1,1) PRIMARY KEY,
        id_pedido bigint NOT NULL REFERENCES dbo.tienda_pedidos(id_pedido),
        clave_envio uniqueidentifier NOT NULL UNIQUE,
        metodo varchar(12) NOT NULL DEFAULT 'YAPE' CHECK (metodo = 'YAPE'),
        monto decimal(16,2) NOT NULL CHECK (monto > 0),
        comprobante_clave varchar(80) NOT NULL UNIQUE,
        referencia_yape varchar(80) NULL,
        estado varchar(12) NOT NULL DEFAULT 'PENDIENTE'
            CHECK (estado IN ('PENDIENTE','APROBADO','RECHAZADO')),
        enviado_utc datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        validado_utc datetime2(0) NULL,
        usuario_validador int NULL REFERENCES dbo.usuarios(id_usuario),
        observacion nvarchar(500) NULL,
        reembolso_utc datetime2(0) NULL,
        reembolso_referencia varchar(80) NULL,
        CONSTRAINT CK_tienda_pagos_revision CHECK (
            (estado = 'PENDIENTE' AND validado_utc IS NULL AND usuario_validador IS NULL)
            OR (estado = 'RECHAZADO' AND validado_utc IS NOT NULL AND usuario_validador IS NOT NULL)
            OR (estado = 'APROBADO' AND validado_utc IS NOT NULL AND usuario_validador IS NOT NULL AND referencia_yape IS NOT NULL)
        ),
        CONSTRAINT CK_tienda_pagos_reembolso CHECK (
            (reembolso_utc IS NULL AND reembolso_referencia IS NULL)
            OR (estado = 'APROBADO' AND reembolso_utc IS NOT NULL AND reembolso_referencia IS NOT NULL)
        )
    );
    CREATE UNIQUE INDEX UX_tienda_pago_pendiente ON dbo.tienda_pagos(id_pedido) WHERE estado = 'PENDIENTE';
    CREATE UNIQUE INDEX UX_tienda_pago_aprobado ON dbo.tienda_pagos(id_pedido) WHERE estado = 'APROBADO';
    CREATE UNIQUE INDEX UX_tienda_referencia_yape ON dbo.tienda_pagos(referencia_yape) WHERE estado = 'APROBADO';

    CREATE TABLE dbo.tienda_pedido_eventos (
        id_evento bigint IDENTITY(1,1) PRIMARY KEY,
        id_pedido bigint NOT NULL REFERENCES dbo.tienda_pedidos(id_pedido),
        estado varchar(25) NOT NULL
            CHECK (estado IN ('PENDIENTE_PAGO','PENDIENTE_VALIDACION','PAGADO','LISTO_RECOJO','ENTREGADO','CANCELADO')),
        usuario_responsable int NULL REFERENCES dbo.usuarios(id_usuario),
        motivo nvarchar(300) NULL,
        creado_utc datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_tienda_eventos_pedido ON dbo.tienda_pedido_eventos(id_pedido, id_evento);

    ALTER TABLE dbo.movimientos_inventario ADD id_pedido bigint NULL
        CONSTRAINT FK_movimientos_pedido REFERENCES dbo.tienda_pedidos(id_pedido);
    EXEC sys.sp_executesql N'ALTER TABLE dbo.movimientos_inventario ADD CONSTRAINT CK_movimientos_origen_pedido
        CHECK (id_pedido IS NULL OR (id_cita IS NULL AND tipo_movimiento IN (''ENTRADA'',''SALIDA'')));';
    EXEC sys.sp_executesql N'CREATE UNIQUE INDEX UX_movimientos_pedido_producto_tipo
        ON dbo.movimientos_inventario(id_pedido, id_producto, tipo_movimiento)
        WHERE id_pedido IS NOT NULL;';

    -- Emisión interna. La emisión fiscal requiere una integración aparte.
    CREATE TABLE dbo.tienda_boletas (
        id_boleta bigint IDENTITY(1,1) PRIMARY KEY,
        id_pedido bigint NOT NULL UNIQUE REFERENCES dbo.tienda_pedidos(id_pedido),
        numero_boleta varchar(30) NOT NULL UNIQUE,
        total decimal(16,2) NOT NULL CHECK (total > 0),
        estado varchar(10) NOT NULL DEFAULT 'EMITIDA' CHECK (estado IN ('EMITIDA','ANULADA')),
        emitida_utc datetime2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        anulada_utc datetime2(0) NULL,
        CONSTRAINT CK_tienda_boletas_anulacion CHECK (
            (estado = 'EMITIDA' AND anulada_utc IS NULL) OR (estado = 'ANULADA' AND anulada_utc IS NOT NULL)
        )
    );

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
