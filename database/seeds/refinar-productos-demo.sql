SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'YulisaSpaDB'
    OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero = N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email = 'clienta@example.test' AND dni = '00000002')
    THROW 51000, N'Se requiere la base aislada de demostración de YulisaSpa.', 1;

BEGIN TRANSACTION;

UPDATE p
SET nombre = v.nombre, descripcion = v.descripcion, id_categoria = COALESCE(p.id_categoria, c.id_categoria)
FROM dbo.productos p
JOIN (VALUES
    (N'Aceite capilar', N'Aceite capilar', N'Aceite cosmético para una rutina de cuidado del cabello.', 'cabello'),
    (N'Aceite capilar extra', N'Aceite capilar extra', N'Variante extra de aceite cosmético para el cabello. Fórmula y contenido por confirmar.', 'cabello'),
    (N'Esmalte rosado', N'Esmalte rosado', N'Esmalte en tono rosado para dar color a las uñas.', 'unas'),
    (N'esmalte verde', N'Esmalte verde', N'Esmalte en tono verde para el acabado de pedicure.', 'unas'),
    (N'Mascarilla facial', N'Mascarilla facial', N'Mascarilla hidratante para complementar el cuidado del rostro.', 'rostro'),
    (N'Shampoo Profesional', N'Shampoo para cabello tratado', N'Limpieza capilar para cabello previamente tratado.', 'cabello'),
    (N'Shampoo suave', N'Shampoo suave', N'Limpieza diaria para una rutina capilar suave.', 'cabello'),
    (N'Acondicionador hidratante', N'Acondicionador hidratante', N'Cuidado cosmético para cabello seco después del lavado.', 'cabello'),
    (N'Protector térmico capilar', N'Protector térmico capilar', N'Complemento de preparación antes del peinado con calor.', 'cabello'),
    (N'Mascarilla capilar hidratante', N'Mascarilla capilar hidratante', N'Cuidado intensivo de la rutina cosmética para cabello seco.', 'cabello'),
    (N'Gel limpiador facial', N'Gel limpiador facial', N'Limpieza cosmética del rostro en textura gel.', 'rostro'),
    (N'Crema hidratante facial', N'Crema hidratante facial', N'Crema cosmética para el paso de hidratación del rostro.', 'rostro'),
    (N'Aceite para cutículas', N'Aceite para cutículas', N'Aceite cosmético para el cuidado del contorno de las uñas.', 'unas'),
    (N'Base protectora de uñas', N'Base protectora de uñas', N'Primera capa de preparación antes de aplicar el esmalte.', 'unas')
) v(anterior,nombre,descripcion,slug) ON p.nombre IN (v.anterior, v.nombre)
JOIN dbo.producto_categorias c ON c.slug = v.slug
WHERE p.estado = 1;

UPDATE dbo.productos
SET descripcion = LTRIM(SUBSTRING(descripcion, CHARINDEX(N'·', descripcion) + 1, LEN(descripcion)))
WHERE descripcion LIKE N'Demo · %' OR descripcion LIKE N'Demostración académica · %';

COMMIT TRANSACTION;
