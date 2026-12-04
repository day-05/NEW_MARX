SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'YulisaSpaDB'
    OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero = N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email = 'clienta@example.test' AND dni = '00000002')
    THROW 51000, N'Se requiere la base aislada de demostración de YulisaSpa.', 1;

BEGIN TRANSACTION;

UPDATE s
SET categoria = v.categoria, nombre = v.nombre, descripcion = v.descripcion
FROM dbo.servicios s JOIN (VALUES
    (N'alisado', N'Alisado', N'Cabello', N'Alisado capilar con revisión del largo y del acabado deseado.'),
    (N'botox mujer 66666666', N'Tratamiento facial personalizado', N'Tratamientos faciales', N'Consulta con el estudio el alcance y los pasos de la sesión facial.'),
    (N'cejas', N'Modelado de cejas', N'Cejas', N'Definición del contorno para mantener o modificar la forma de las cejas.'),
    (N'Diseño de cejas', N'Diseño de cejas', N'Cejas', N'Diseño inicial y perfilado con un acabado natural.'),
    (N'Diseño personalizado de cejas', N'Diseño personalizado de cejas', N'Cejas', N'Trazado de simetría y revisión de la forma y el acabado antes del perfilado.'),
    (N'Perfilado de cejas', N'Perfilado de cejas', N'Cejas', N'Mantenimiento de un diseño existente y limpieza del vello fuera del contorno.'),
    (N'Manicure clásica', N'Manicure clásica', N'Manicure y uñas', N'Limado, preparación de uñas y esmaltado clásico.'),
    (N'Pedicure spa', N'Pedicure spa', N'Pedicure y cuidado de pies', N'Cuidado estético de los pies con preparación de uñas y esmaltado.'),
    (N'Laminado de cejas', N'Laminado de cejas', N'Cejas', N'Peinado y definición de las cejas para un acabado uniforme.'),
    (N'Limpieza facial suave', N'Limpieza facial suave', N'Tratamientos faciales', N'Limpieza cosmética suave seguida de hidratación.'),
    (N'Hidratación capilar', N'Hidratación capilar', N'Cabello', N'Cuidado cosmético enfocado en suavidad para cabello seco.'),
    (N'Corte y peinado', N'Corte y peinado', N'Cabello', N'Corte según el estilo acordado y peinado de acabado.'),
    (N'Balayage', N'Balayage', N'Cabello', N'Coloración parcial que aporta dimensión mediante reflejos degradados.'),
    (N'Tinte semipermanente', N'Tinte semipermanente', N'Cabello', N'Coloración temporal con tono elegido en el estudio.')
) v(anterior,nombre,categoria,descripcion) ON s.nombre IN (v.anterior, v.nombre)
WHERE s.estado = 1;

UPDATE dbo.servicios SET categoria = N'Tratamientos faciales' WHERE categoria = N'Faciales';
UPDATE dbo.servicios SET categoria = N'Manicure y uñas' WHERE categoria = N'Uñas';

UPDATE dbo.servicios
SET descripcion = LTRIM(SUBSTRING(descripcion, CHARINDEX(N'·', descripcion) + 1, LEN(descripcion)))
WHERE descripcion LIKE N'Demo · %' OR descripcion LIKE N'Demostración académica · %';

COMMIT TRANSACTION;
