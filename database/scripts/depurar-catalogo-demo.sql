USE [YulisaSpaDB];
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero = 'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email = 'clienta@example.test' AND dni = '00000002')
    THROW 50000, 'Solo se permite sobre la base aislada demo.', 1;

UPDATE dbo.servicios SET nombre = N'Tratamiento capilar nutritivo',
    descripcion = N'Demo · Tratamiento cosmético capilar. Precio ficticio para evaluación.'
WHERE nombre = N'botox mujer 66666666';

INSERT dbo.servicios (nombre, descripcion, precio, duracion_minutos, estado, fecha_registro)
SELECT v.nombre, N'Demo · Servicio y precio ficticios para evaluación universitaria.', v.precio, v.minutos, 1, SYSDATETIME()
FROM (VALUES
    (N'Manicure francesa', 40.00, 45),
    (N'Manicure semipermanente', 60.00, 60),
    (N'Pedicure clásica', 35.00, 40),
    (N'Pedicure semipermanente', 65.00, 65)
) v(nombre, precio, minutos)
WHERE NOT EXISTS (SELECT 1 FROM dbo.servicios s WHERE s.nombre = v.nombre);
COMMIT;
