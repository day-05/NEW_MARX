const { sql, poolPromise } = require("../config/database");

/*
====================================================
OBTENER TODAS LAS BOLETAS
====================================================
*/
async function obtenerBoletas(idTrabajador = null) {
    const pool = await poolPromise;
    const resultado = await pool.request().input("id_trabajador", sql.Int, idTrabajador).query(`
        SELECT
            b.id_boleta,
            b.id_cita,
            b.numero_boleta,
            b.subtotal,
            ISNULL((
                SELECT TOP 1 p1.monto 
                FROM pagos p1 
                WHERE p1.id_cita = b.id_cita AND p1.estado = 'APROBADO' 
                ORDER BY p1.id_pago ASC
            ), 0) AS adelanto_inicial,
            ISNULL((
                SELECT SUM(p2.monto) 
                FROM pagos p2 
                WHERE p2.id_cita = b.id_cita AND p2.estado = 'APROBADO'
            ), 0) AS total_abonado,
            b.total,
            b.fecha_emision,
            b.estado,
            c.fecha,
            CONVERT(char(8), c.hora_inicio, 108) AS hora_inicio,
            c.estado AS estado_cita,
            cl.id_cliente,
            cl.dni,
            cl.nombres,
            cl.apellidos,
            cl.telefono
        FROM boletas b
        INNER JOIN citas c
            ON b.id_cita = c.id_cita
        INNER JOIN clientes cl
            ON c.id_cliente = cl.id_cliente
        WHERE @id_trabajador IS NULL OR c.id_trabajador = @id_trabajador
        ORDER BY
            b.fecha_emision DESC
    `);
    return resultado.recordset;
}

/*
====================================================
OBTENER BOLETA POR ID
====================================================
*/
async function obtenerBoletaPorId(idBoleta) {
    const pool = await poolPromise;
    const resultado = await pool.request()
        .input("id_boleta", sql.Int, idBoleta)
        .query(`
            SELECT
                b.id_boleta,
                b.id_cita,
                b.numero_boleta,
                b.subtotal,
                ISNULL((
                    SELECT TOP 1 p1.monto 
                    FROM pagos p1 
                    WHERE p1.id_cita = b.id_cita AND p1.estado = 'APROBADO' 
                    ORDER BY p1.id_pago ASC
                ), 0) AS adelanto_inicial,
                ISNULL((
                    SELECT SUM(p2.monto) 
                    FROM pagos p2 
                    WHERE p2.id_cita = b.id_cita AND p2.estado = 'APROBADO'
                ), 0) AS total_abonado,
                b.total,
                b.fecha_emision,
                b.estado,
                c.fecha,
                CONVERT(char(8), c.hora_inicio, 108) AS hora_inicio,
                c.estado AS estado_cita,
                c.observaciones,
                cl.id_cliente,
                cl.dni,
                cl.nombres,
                cl.apellidos,
                cl.telefono,
                cl.email
            FROM boletas b
            INNER JOIN citas c
                ON b.id_cita = c.id_cita
            INNER JOIN clientes cl
                ON c.id_cliente = cl.id_cliente
            WHERE b.id_boleta = @id_boleta
        `);
    return resultado.recordset[0] || null;
}

/*
====================================================
OBTENER DETALLE DE UNA BOLETA
====================================================
*/
async function obtenerDetalleBoleta(idBoleta) {
    const pool = await poolPromise;
    const resultado = await pool.request()
        .input("id_boleta", sql.Int, idBoleta)
        .query(`
            SELECT
                id_boleta_detalle,
                id_boleta,
                tipo_item,
                descripcion,
                cantidad,
                precio_unitario,
                subtotal
            FROM boleta_detalle
            WHERE id_boleta = @id_boleta
            ORDER BY id_boleta_detalle
        `);
    return resultado.recordset;
}

/*
====================================================
VERIFICAR SI UNA CITA YA TIENE BOLETA
====================================================
*/
async function obtenerBoletaPorCita(idCita) {
    const pool = await poolPromise;
    const resultado = await pool.request()
        .input("id_cita", sql.Int, idCita)
        .query(`
            SELECT
                b.id_boleta,
                b.id_cita,
                b.numero_boleta,
                b.subtotal,
                ISNULL((
                    SELECT TOP 1 p1.monto 
                    FROM pagos p1 
                    WHERE p1.id_cita = b.id_cita AND p1.estado = 'APROBADO' 
                    ORDER BY p1.id_pago ASC
                ), 0) AS adelanto_inicial,
                ISNULL((
                    SELECT SUM(p2.monto) 
                    FROM pagos p2 
                    WHERE p2.id_cita = b.id_cita AND p2.estado = 'APROBADO'
                ), 0) AS total_abonado,
                b.total,
                b.fecha_emision,
                b.estado
            FROM boletas b
            WHERE b.id_cita = @id_cita
        `);
    return resultado.recordset[0] || null;
}

/*
====================================================
CREAR BOLETA DESDE UNA CITA
====================================================
*/
async function crearBoleta(idCita) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    try {
        await transaction.begin();

        /*
        ------------------------------------------------
        1. VERIFICAR CITA
        ------------------------------------------------
        */
        const citaResultado =
            await transaction.request()
                .input("id_cita", sql.Int, idCita)
                .query(`
                    SELECT
                        c.id_cita,
                        c.id_cliente,
                        c.estado,
                        cl.nombres,
                        cl.apellidos,
                        cl.dni
                    FROM citas c
                    INNER JOIN clientes cl
                        ON c.id_cliente = cl.id_cliente
                    WHERE c.id_cita = @id_cita
                `);
        const cita = citaResultado.recordset[0];
        if (!cita) {
            throw new Error("CITA_NO_ENCONTRADA");
        }

        if (cita.estado !== "ATENDIDA") {
            throw new Error("CITA_NO_ATENDIDA");
        }

        /*
        ------------------------------------------------
        2. VERIFICAR SI YA EXISTE BOLETA
        ------------------------------------------------
        */
        const boletaExistente =
            await transaction.request()
                .input("id_cita", sql.Int, idCita)
                .query(`
                    SELECT id_boleta
                    FROM boletas
                    WHERE id_cita = @id_cita
                `);
        if (boletaExistente.recordset.length > 0) {
            throw new Error("BOLETA_YA_EXISTE");
        }

        /*
        ------------------------------------------------
        3. OBTENER SERVICIOS DE LA CITA
        ------------------------------------------------
        */
        const serviciosResultado =
            await transaction.request()
                .input("id_cita", sql.Int, idCita)
                .query(`
                    SELECT
                        cd.id_servicio,
                        s.nombre,
                        cd.cantidad,
                        cd.precio_unitario,
                        cd.subtotal
                    FROM cita_detalle cd
                    INNER JOIN servicios s
                        ON cd.id_servicio = s.id_servicio
                    WHERE cd.id_cita = @id_cita
                `);

        /*
        ------------------------------------------------
        4. OBTENER PRODUCTOS CONSUMIDOS
        ------------------------------------------------
        */
        const productosResultado =
            await transaction.request()
                .input("id_cita", sql.Int, idCita)
                .query(`
                    SELECT
                        cp.id_producto,
                        p.nombre,
                        cp.cantidad,
                        cp.precio_unitario,
                        cp.subtotal
                    FROM consumo_productos cp
                    INNER JOIN productos p
                        ON cp.id_producto = p.id_producto
                    WHERE cp.id_cita = @id_cita
                `);

        /*
        ------------------------------------------------
        5. CALCULAR SUBTOTAL
        ------------------------------------------------
        */
        let subtotal = 0;
        for (const servicio of serviciosResultado.recordset) {
            subtotal += Number(servicio.subtotal);
        }
        for (const producto of productosResultado.recordset) {
            subtotal += Number(producto.subtotal);
        }
        subtotal = Number(subtotal.toFixed(2));

        /*
        ------------------------------------------------
        6. OBTENER ADELANTOS APROBADOS
        ------------------------------------------------
        */
        const pagosResultado =
            await transaction.request()
                .input("id_cita", sql.Int, idCita)
                .query(`
                    SELECT
                        ISNULL(SUM(monto), 0) AS adelanto
                    FROM pagos
                    WHERE id_cita = @id_cita
                    AND estado = 'APROBADO'
                `);
        let adelanto = Number(pagosResultado.recordset[0].adelanto);
        if (adelanto > subtotal) {
            adelanto = subtotal;
        }

        /*
        ------------------------------------------------
        7. TOTAL
        ------------------------------------------------
        */
        const total = subtotal;

        /*
        ------------------------------------------------
        8. GENERAR NÚMERO DE BOLETA
        ------------------------------------------------
        */
        const numeroResultado =
            await transaction.request()
                .query(`
                    SELECT
                        COUNT(*) + 1 AS siguiente
                    FROM boletas
                `);
        const siguiente = numeroResultado.recordset[0].siguiente;
        const numeroBoleta = `B001-${String(siguiente).padStart(6, "0")}`;

        /*
        ------------------------------------------------
        9. CREAR BOLETA
        ------------------------------------------------
        */
        const boletaResultado =
            await transaction.request()
                .input("id_cita", sql.Int, idCita)
                .input("numero_boleta", sql.VarChar(50), numeroBoleta)
                .input("subtotal", sql.Decimal(10, 2), subtotal)
                .input("adelanto", sql.Decimal(10, 2), adelanto)
                .input("total", sql.Decimal(10, 2), total)
                .input("estado", sql.VarChar(30), "EMITIDA")
                .query(`
                    INSERT INTO boletas
                    (
                        id_cita,
                        numero_boleta,
                        subtotal,
                        adelanto,
                        total,
                        fecha_emision,
                        estado
                    )
                    OUTPUT INSERTED.*
                    VALUES
                    (
                        @id_cita,
                        @numero_boleta,
                        @subtotal,
                        @adelanto,
                        @total,
                        SYSDATETIME(),
                        @estado
                    )
                `);
        const boleta = boletaResultado.recordset[0];

        /*
        ------------------------------------------------
        10. AGREGAR SERVICIOS A boleta_detalle
        ------------------------------------------------
        */
        for (const servicio of serviciosResultado.recordset) {
            await transaction.request()
                .input("id_boleta", sql.Int, boleta.id_boleta)
                .input("tipo_item", sql.VarChar(30), "SERVICIO")
                .input("descripcion", sql.VarChar(200), servicio.nombre)
                .input("cantidad", sql.Int, servicio.cantidad)
                .input("precio_unitario", sql.Decimal(10, 2), servicio.precio_unitario)
                .input("subtotal", sql.Decimal(10, 2), servicio.subtotal)
                .query(`
                    INSERT INTO boleta_detalle
                    (
                        id_boleta,
                        tipo_item,
                        descripcion,
                        cantidad,
                        precio_unitario,
                        subtotal
                    )
                    VALUES
                    (
                        @id_boleta,
                        @tipo_item,
                        @descripcion,
                        @cantidad,
                        @precio_unitario,
                        @subtotal
                    )
                `);
        }

        /*
        ------------------------------------------------
        11. AGREGAR PRODUCTOS A boleta_detalle
        ------------------------------------------------
        */
        for (const producto of productosResultado.recordset) {
            await transaction.request()
                .input("id_boleta", sql.Int, boleta.id_boleta)
                .input("tipo_item", sql.VarChar(30), "PRODUCTO")
                .input("descripcion", sql.VarChar(200), producto.nombre)
                .input("cantidad", sql.Int, producto.cantidad)
                .input("precio_unitario", sql.Decimal(10, 2), producto.precio_unitario)
                .input("subtotal", sql.Decimal(10, 2), producto.subtotal)
                .query(`
                    INSERT INTO boleta_detalle
                    (
                        id_boleta,
                        tipo_item,
                        descripcion,
                        cantidad,
                        precio_unitario,
                        subtotal
                    )
                    VALUES
                    (
                        @id_boleta,
                        @tipo_item,
                        @descripcion,
                        @cantidad,
                        @precio_unitario,
                        @subtotal
                    )
                `);
        }

        await transaction.commit();
        return {
            boleta,
            servicios: serviciosResultado.recordset,
            productos: productosResultado.recordset,
            adelanto
        };
    } catch (error) {
        try {
            await transaction.rollback();
        } catch (rollbackError) {
            console.error("Error al hacer rollback:", rollbackError);
        }
        throw error;
    }
}

module.exports = {
    obtenerBoletas,
    obtenerBoletaPorId,
    obtenerDetalleBoleta,
    obtenerBoletaPorCita,
    crearBoleta
};
