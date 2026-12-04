SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'YulisaSpaDB'
    OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero = N'Entorno de desarrollo')
    OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email = 'clienta@example.test' AND dni = '00000002')
    THROW 51000, N'La carga solo es válida en la instancia aislada de demostración.', 1;

BEGIN TRANSACTION;

INSERT dbo.servicios(nombre, descripcion, precio, duracion_minutos, estado, fecha_registro,
    modalidad_precio, precio_desde, precio_hasta, categoria)
SELECT fila.nombre, N'Demostración académica · ' + fila.descripcion,
    CASE WHEN fila.modo = 'FIJO' THEN fila.base END, fila.minutos, 1, SYSDATETIME(),
    fila.modo, CASE WHEN fila.modo = 'DESDE' THEN fila.base END, fila.tope, fila.categoria
FROM (VALUES
    (N'Cejas', N'Diseño personalizado de cejas', N'Trazado de simetría y definición según preferencias de acabado.', 'FIJO', 40.00, NULL, 30),
    (N'Cejas', N'Perfilado de cejas', N'Retira el vello fuera de la línea de diseño y define el contorno.', 'FIJO', 45.00, NULL, 25),
    (N'Cejas', N'Diseño de cejas con henna', N'Definición temporal con elección del tono cosmético.', 'FIJO', 75.00, NULL, 45),
    (N'Cejas', N'Microblading', N'Diseño pelo a pelo. Requiere evaluación del diseño y del retoque.', 'DESDE', 450.00, 620.00, 120),
    (N'Cejas', N'Micropigmentación de cejas', N'El estilo y alcance se determinan en una evaluación previa.', 'DESDE', 550.00, 790.00, 135),
    (N'Cejas', N'Powder Brows', N'Acabado sombreado. Precio estimado según diseño y evaluación.', 'DESDE', 600.00, 810.00, 130),
    (N'Cejas', N'Hybrid Brows', N'Combina trazo y sombreado. El diseño se evalúa antes de cotizar.', 'COTIZACION', NULL, NULL, 145),
    (N'Cejas', N'Retoque de micropigmentación', N'Evaluación del trabajo anterior y del alcance del retoque.', 'COTIZACION', NULL, NULL, 90),
    (N'Pestañas', N'Lifting de pestañas', N'Elevación cosmética con acabado natural.', 'FIJO', 100.00, NULL, 55),
    (N'Pestañas', N'Lifting de pestañas con tinte', N'Elevación y tinte cosmético para intensificar el tono.', 'FIJO', 125.00, NULL, 65),
    (N'Pestañas', N'Extensiones clásicas de pestañas', N'Aplicación clásica según el diseño y el tiempo de trabajo.', 'DESDE', 130.00, 175.00, 95),
    (N'Pestañas', N'Extensiones híbridas de pestañas', N'Combina fibras de distintas densidades según el diseño.', 'DESDE', 160.00, 220.00, 115),
    (N'Pestañas', N'Volumen ruso de pestañas', N'Diseño de mayor densidad con evaluación previa.', 'DESDE', 220.00, 320.00, 150),
    (N'Pestañas', N'Retiro profesional de extensiones', N'Retiro estético de extensiones de pestañas.', 'FIJO', 65.00, NULL, 40),
    (N'Cabello', N'Diagnóstico capilar estético', N'Revisión estética de textura, rutina y acabado deseado.', 'FIJO', 55.00, NULL, 35),
    (N'Cabello', N'Lavado y brushing', N'Lavado y secado con acabado modelado.', 'FIJO', 65.00, NULL, 45),
    (N'Cabello', N'Hidratación capilar profunda', N'Cuidado cosmético para cabello seco con evaluación de largo.', 'DESDE', 100.00, 145.00, 60),
    (N'Cabello', N'Nutrición capilar', N'Aplicación de mascarilla cosmética según textura y largo.', 'DESDE', 115.00, 175.00, 70),
    (N'Cabello', N'Reconstrucción capilar', N'Cuidado cosmético planificado tras la evaluación del cabello.', 'DESDE', 150.00, 220.00, 80),
    (N'Cabello', N'Botox capilar', N'Tratamiento cosmético cuyo alcance depende del largo del cabello.', 'DESDE', 180.00, 280.00, 100),
    (N'Cabello', N'Alisado orgánico', N'El importe depende de largo, volumen y evaluación previa.', 'DESDE', 250.00, 390.00, 145),
    (N'Cabello', N'Nanoplastia capilar', N'Tratamiento cosmético con evaluación de textura y largo.', 'DESDE', 300.00, 460.00, 170),
    (N'Cabello', N'Retoque de raíces', N'Coloración en la zona de crecimiento con evaluación del tono.', 'DESDE', 140.00, 195.00, 90),
    (N'Cabello', N'Babylights', N'Diseño de reflejos finos. El coste depende de cobertura y largo.', 'DESDE', 320.00, 480.00, 175),
    (N'Cabello', N'Matización capilar', N'Ajuste de reflejos y tono cosmético tras evaluación.', 'DESDE', 110.00, 160.00, 65),
    (N'Manicure y uñas', N'Manicure spa', N'Cuidado de manos, preparación de uñas y esmalte.', 'FIJO', 65.00, NULL, 55),
    (N'Manicure y uñas', N'Esmaltado semipermanente', N'Preparación y esmaltado con detalle según acabado.', 'DESDE', 70.00, 95.00, 55),
    (N'Manicure y uñas', N'Uñas acrílicas', N'Esculpido según largo y forma; diseño adicional a evaluar.', 'DESDE', 120.00, 190.00, 105),
    (N'Manicure y uñas', N'Soft Gel para uñas', N'Aplicación de extensiones de gel según largo y acabado.', 'DESDE', 110.00, 155.00, 90),
    (N'Manicure y uñas', N'Polygel para uñas', N'Esculpido y acabado con selección de largo y forma.', 'DESDE', 140.00, 205.00, 110),
    (N'Manicure y uñas', N'Nail Art personalizado', N'El precio se determina por cantidad de uñas y complejidad.', 'COTIZACION', NULL, NULL, 70),
    (N'Pedicure y cuidado de pies', N'Pedicure clásica', N'Preparación estética de las uñas de los pies y esmaltado.', 'FIJO', 65.00, NULL, 45),
    (N'Pedicure y cuidado de pies', N'Pedicure con semipermanente', N'Cuidado estético de pies con esmaltado semipermanente.', 'FIJO', 95.00, NULL, 60),
    (N'Pedicure y cuidado de pies', N'Exfoliación e hidratación de pies', N'Cuidado cosmético de los pies y aplicación hidratante.', 'FIJO', 75.00, NULL, 40),
    (N'Tratamientos faciales', N'Limpieza facial profunda', N'Rutina cosmética de limpieza seleccionada tras evaluación.', 'DESDE', 120.00, 180.00, 75),
    (N'Tratamientos faciales', N'Hidratación facial', N'Preparación cosmética con aplicación hidratante.', 'FIJO', 115.00, NULL, 55),
    (N'Tratamientos faciales', N'Dermaplaning estético', N'Cuidado estético sujeto a evaluación de la piel.', 'DESDE', 150.00, 210.00, 65),
    (N'Tratamientos faciales', N'Evaluación estética facial', N'Revisión de preferencias cosméticas y tolerancia declarada.', 'FIJO', 55.00, NULL, 35),
    (N'Bienestar', N'Masaje relajante', N'Sesión de bienestar y cuidado corporal no clínico.', 'FIJO', 115.00, NULL, 60),
    (N'Bienestar', N'Exfoliación corporal', N'Cuidado cosmético de exfoliación e hidratación.', 'FIJO', 125.00, NULL, 55),
    (N'Maquillaje', N'Maquillaje social', N'Acabado para eventos. Alcance y acabado se acuerdan previamente.', 'DESDE', 150.00, 230.00, 80),
    (N'Maquillaje', N'Maquillaje para novias', N'Evaluación y propuesta personalizada para el evento.', 'COTIZACION', NULL, NULL, 120)
) fila(categoria,nombre,descripcion,modo,base,tope,minutos)
WHERE NOT EXISTS (SELECT 1 FROM dbo.servicios s WHERE s.nombre = fila.nombre);

INSERT dbo.producto_categorias(nombre,slug,activa)
SELECT fila.nombre,fila.slug,1
FROM (VALUES (N'Cejas','cejas'),(N'Pestañas','pestanas'),(N'Cuidado corporal','corporal'),(N'Accesorios y kits','kits')) fila(nombre,slug)
WHERE NOT EXISTS (SELECT 1 FROM dbo.producto_categorias c WHERE c.slug=fila.slug);

INSERT dbo.productos(nombre,descripcion,precio,stock,estado,fecha_registro,id_categoria)
SELECT fila.nombre, N'Demostración académica · ' + fila.descripcion,fila.precio,fila.stock,1,SYSDATETIME(),c.id_categoria
FROM (VALUES
    ('cabello',N'Shampoo hidratante sin sulfatos',N'Limpieza cosmética para cabello seco.',48.00,11),
    ('cabello',N'Mascarilla nutritiva de sellado',N'Cuidado cosmético para complementar el lavado.',62.00,12),
    ('cabello',N'Sérum para puntas',N'Acabado cosmético para medios y puntas.',54.00,9),
    ('cabello',N'Crema de peinado ligera',N'Facilita el acabado diario sin fijación rígida.',43.00,12),
    ('cejas',N'Gel transparente para cejas',N'Fijación cosmética para definir el peinado.',36.00,12),
    ('cejas',N'Lápiz biselado para cejas',N'Definición cosmética con punta biselada.',48.00,10),
    ('cejas',N'Cepillo angular para cejas',N'Accesorio de aplicación y peinado.',29.00,10),
    ('pestanas',N'Cepillo reutilizable para pestañas',N'Accesorio de peinado para uso individual.',25.00,12),
    ('pestanas',N'Espuma de limpieza para pestañas',N'Limpieza cosmética de la zona de pestañas.',53.00,9),
    ('pestanas',N'Rizador de pestañas',N'Accesorio cosmético de acabado.',41.00,0),
    ('rostro',N'Espuma limpiadora suave',N'Limpieza cosmética ligera del rostro.',52.00,12),
    ('rostro',N'Mascarilla facial humectante',N'Complemento cosmético para cuidado facial.',64.00,10),
    ('rostro',N'Sérum facial hidratante',N'Complemento de hidratación para una rutina cosmética.',83.00,8),
    ('unas',N'Crema reparadora para manos',N'Cuidado cosmético de manos y cutículas.',34.00,10),
    ('unas',N'Top coat de acabado brillante',N'Acabado cosmético para esmalte.',35.00,13),
    ('unas',N'Lima de vidrio para uñas',N'Accesorio de perfilado estético.',31.00,11),
    ('corporal',N'Exfoliante corporal de grano fino',N'Complemento cosmético de cuidado corporal.',56.00,8),
    ('corporal',N'Crema nutritiva para pies',N'Cuidado hidratante cosmético para pies.',45.00,9),
    ('corporal',N'Loción corporal ligera',N'Complemento hidratante para uso diario.',49.00,11),
    ('kits',N'Kit de cuidado capilar en casa',N'Selección de tres productos cosméticos capilares.',119.00,7),
    ('kits',N'Kit estético de manos',N'Selección para una rutina cosmética de manos.',82.00,9),
    ('kits',N'Kit básico de cejas',N'Selección de accesorios para peinado y definición.',76.00,6)
) fila(slug,nombre,descripcion,precio,stock)
JOIN dbo.producto_categorias c ON c.slug = fila.slug
WHERE NOT EXISTS (SELECT 1 FROM dbo.productos p WHERE p.nombre = fila.nombre);

COMMIT TRANSACTION;
