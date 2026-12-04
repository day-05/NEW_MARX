USE [YulisaSpaDB];
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero = 'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email = 'clienta@example.test' AND dni = '00000002')
    THROW 50000, 'Se requiere la base aislada de demostracion de YulisaSpa.', 1;

UPDATE dbo.configuracion
SET email = 'contacto@example.test', telefono = NULL
WHERE descripcion_hero = 'Entorno de desarrollo'
    AND (ISNULL(email, '') <> 'contacto@example.test' OR telefono IS NOT NULL);

INSERT dbo.servicios (nombre, descripcion, precio, duracion_minutos, estado, fecha_registro)
SELECT v.nombre, v.descripcion, v.precio, v.minutos, 1, SYSDATETIME()
FROM (VALUES
    (N'Manicure clásica', N'Demo · Limado y esmaltado de uñas.', 30.00, 35),
    (N'Pedicure spa', N'Demo · Arreglo y esmaltado de uñas de los pies.', 50.00, 50),
    (N'Diseño de cejas', N'Demo · Perfilado personalizado de cejas.', 25.00, 20),
    (N'Laminado de cejas', N'Demo · Peinado y definición de cejas.', 65.00, 45),
    (N'Limpieza facial suave', N'Demo · Limpieza cosmética e hidratación facial.', 65.00, 45),
    (N'Hidratación capilar', N'Demo · Tratamiento cosmético para cabello seco.', 55.00, 40),
    (N'Corte y peinado', N'Demo · Corte y acabado para cabello.', 45.00, 35),
    (N'Balayage', N'Demo · Coloración parcial del cabello.', 180.00, 150),
    (N'Tinte semipermanente', N'Demo · Coloración temporal del cabello.', 90.00, 90)
) v(nombre, descripcion, precio, minutos)
WHERE NOT EXISTS (SELECT 1 FROM dbo.servicios s WHERE s.nombre = v.nombre);

INSERT dbo.producto_categorias (nombre, slug, activa)
SELECT v.nombre, v.slug, 1
FROM (VALUES (N'Cabello', 'cabello'), (N'Rostro', 'rostro'), (N'Uñas', 'unas')) v(nombre, slug)
WHERE NOT EXISTS (SELECT 1 FROM dbo.producto_categorias c WHERE c.slug = v.slug);

DECLARE @productos TABLE (nombre nvarchar(150), descripcion nvarchar(500), precio decimal(10,2), stock int, slug varchar(100));
INSERT @productos VALUES
    (N'Shampoo suave', N'Demo · Limpieza diaria para cabello.', 28.00, 16, 'cabello'),
    (N'Acondicionador hidratante', N'Demo · Cuidado para cabello seco.', 32.00, 12, 'cabello'),
    (N'Protector térmico capilar', N'Demo · Cuidado cosmético para peinado.', 39.00, 11, 'cabello'),
    (N'Mascarilla capilar hidratante', N'Demo · Cuidado para cabello seco.', 36.00, 0, 'cabello'),
    (N'Gel limpiador facial', N'Demo · Limpieza cosmética de rostro.', 26.00, 9, 'rostro'),
    (N'Crema hidratante facial', N'Demo · Hidratación cosmética de rostro.', 44.00, 10, 'rostro'),
    (N'Aceite para cutículas', N'Demo · Cuidado cosmético de uñas.', 16.00, 15, 'unas'),
    (N'Base protectora de uñas', N'Demo · Base para esmaltado.', 19.00, 10, 'unas');

INSERT dbo.productos (nombre, descripcion, precio, stock, estado, fecha_registro, id_categoria)
SELECT v.nombre, v.descripcion, v.precio, v.stock, 1, SYSDATETIME(), c.id_categoria
FROM @productos v JOIN dbo.producto_categorias c ON c.slug = v.slug
WHERE NOT EXISTS (SELECT 1 FROM dbo.productos p WHERE p.nombre = v.nombre);

UPDATE p
SET id_categoria = c.id_categoria
FROM dbo.productos p JOIN @productos v ON v.nombre = p.nombre
JOIN dbo.producto_categorias c ON c.slug = v.slug
WHERE p.id_categoria IS NULL AND p.descripcion LIKE 'Demo%';

-- Cita ficticia para demostrar la consulta de un turno ocupado.
INSERT dbo.citas (id_cliente, fecha, hora_inicio, hora_fin, estado, observaciones, fecha_creacion)
SELECT c.id_cliente, '20300110', '11:00', '12:00', 'PENDIENTE', 'Demostracion LIA: cruce de agenda', SYSDATETIME()
FROM dbo.clientes c
WHERE c.email = 'clienta@example.test' AND c.dni = '00000002'
    AND NOT EXISTS (SELECT 1 FROM dbo.citas WHERE observaciones = 'Demostracion LIA: cruce de agenda');

COMMIT;
