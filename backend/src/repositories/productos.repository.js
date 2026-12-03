const {
    sql,
    poolPromise
} = require("../config/database");

async function obtenerProductos() {

    const pool = await poolPromise;

    const resultado =
        await pool.request().query(`

            SELECT
                id_producto,
                nombre,
                descripcion,
                precio,
                stock,
                fecha_vencimiento,
                precio_proveedor, -- ➕ NUEVO
                nombre_proveedor,
                imagen_url,
                estado,
                fecha_registro

            FROM productos

            WHERE estado = 1

            ORDER BY nombre;

        `);

    return resultado.recordset;
}

async function crearProducto(datos) {

    const pool = await poolPromise;

    const resultado =
        await pool
            .request()

            .input(
                "nombre",
                sql.VarChar(150),
                datos.nombre
            )

            .input(
                "descripcion",
                sql.VarChar(500),
                datos.descripcion || null
            )

            .input(
                "precio",
                sql.Decimal(10, 2),
                datos.precio
            )

            .input(
                "stock",
                sql.Int,
                datos.stock
            )
            .input("fecha_vencimiento", sql.Date, datos.fecha_vencimiento || null)
            .input("precio_proveedor", sql.Decimal(10, 2), datos.precio_proveedor || null) // ➕ NUEVO
            .input("nombre_proveedor", sql.VarChar(150), datos.nombre_proveedor || null)

            .input(
                "imagen_url",
                sql.VarChar(sql.MAX),
                datos.imagen_url || null
            )

            .query(`

                INSERT INTO productos
                (
                    nombre,
                    descripcion,
                    precio,
                    stock,
                    fecha_vencimiento,
                    precio_proveedor, -- ➕ NUEVO
                    nombre_proveedor, --
                    imagen_url,
                    estado,
                    fecha_registro
                )

                OUTPUT
                    INSERTED.id_producto,
                    INSERTED.nombre,
                    INSERTED.descripcion,
                    INSERTED.precio,
                    INSERTED.stock,
                    INSERTED.fecha_vencimiento,
                    INSERTED.precio_proveedor, -- ➕ NUEVO
                    INSERTED.nombre_proveedor,
                    INSERTED.imagen_url,
                    INSERTED.estado,
                    INSERTED.fecha_registro

                VALUES
                (
                    @nombre,
                    @descripcion,
                    @precio,
                    @stock,
                    @fecha_vencimiento,
                    @precio_proveedor, -- ➕ NUEVO
                    @nombre_proveedor,
                    @imagen_url,
                    1,
                    SYSDATETIME()
                );

            `);

    return resultado.recordset[0];
}
async function aumentarStock(idProducto, cantidad, motivo) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);

    try {
        await transaction.begin();

        const resultadoProducto = await transaction.request()
            .input("id_producto", sql.Int, idProducto)
            .query(`
                SELECT id_producto, nombre, stock
                FROM productos WITH (UPDLOCK, ROWLOCK)
                WHERE id_producto = @id_producto AND estado = 1;
            `);

        if (resultadoProducto.recordset.length === 0) {
            await transaction.rollback();
            return null;
        }

        const producto = resultadoProducto.recordset[0];
        const stockAnterior = producto.stock;
        const stockNuevo = stockAnterior + cantidad;

        await transaction.request()
            .input("id_producto", sql.Int, idProducto)
            .input("stock_nuevo", sql.Int, stockNuevo)
            .query(`
                UPDATE productos
                SET stock = @stock_nuevo
                WHERE id_producto = @id_producto;
            `);

        await transaction.request()
            .input("id_producto", sql.Int, idProducto)
            .input("tipo_movimiento", sql.VarChar(20), "ENTRADA")
            .input("cantidad", sql.Int, cantidad)
            .input("stock_anterior", sql.Int, stockAnterior)
            .input("stock_nuevo", sql.Int, stockNuevo)
            .input("motivo", sql.VarChar(200), motivo || null)
            .input("id_cita", sql.Int, null)
            .input("usuario_responsable", sql.Int, null)
            .query(`
                INSERT INTO movimientos_inventario
                (id_producto, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, motivo, id_cita, fecha_movimiento, usuario_responsable)
                VALUES
                (@id_producto, @tipo_movimiento, @cantidad, @stock_anterior, @stock_nuevo, @motivo, @id_cita, SYSDATETIME(), @usuario_responsable);
            `);

        await transaction.commit();

        return {
            id_producto: producto.id_producto,
            nombre: producto.nombre,
            stock_anterior: stockAnterior,
            cantidad_agregada: cantidad,
            stock_nuevo: stockNuevo
        };

    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}
// En la función actualizarProducto:
async function actualizarProducto(idProducto, datos) {
    const pool = await poolPromise;

    const resultado = await pool.request()
        .input("id_producto", sql.Int, idProducto)
        .input("nombre", sql.VarChar(150), datos.nombre)
        .input("descripcion", sql.VarChar(500), datos.descripcion || null)
        .input("precio", sql.Decimal(10, 2), datos.precio)
        .input("fecha_vencimiento", sql.Date, datos.fecha_vencimiento || null)
        .input("precio_proveedor", sql.Decimal(10, 2), datos.precio_proveedor || null)
        .input("nombre_proveedor", sql.VarChar(150), datos.nombre_proveedor || null) // 👈 ¡ESTO FALTABA!
        .input("imagen_url", sql.VarChar(sql.MAX), datos.imagen_url || null)
        .query(`
            UPDATE productos
            SET
                nombre = @nombre,
                descripcion = @descripcion,
                precio = @precio,
                fecha_vencimiento = @fecha_vencimiento,
                precio_proveedor = @precio_proveedor,
                nombre_proveedor = @nombre_proveedor, -- 👈 ¡ESTO FALTABA!
                imagen_url = @imagen_url
            OUTPUT
                INSERTED.id_producto,
                INSERTED.nombre,
                INSERTED.descripcion,
                INSERTED.precio,
                INSERTED.stock,
                INSERTED.fecha_vencimiento,
                INSERTED.precio_proveedor,
                INSERTED.nombre_proveedor, -- 👈 ¡ESTO FALTABA!
                INSERTED.imagen_url,
                INSERTED.estado,
                INSERTED.fecha_registro
            WHERE id_producto = @id_producto
              AND estado = 1;
        `);

    return resultado.recordset[0] || null;
}

async function desactivarProducto(idProducto) {

    const pool = await poolPromise;

    const resultado = await pool.request()
        .input("id_producto", sql.Int, idProducto)
        .query(`
            UPDATE productos
            SET estado = 0
            OUTPUT
                INSERTED.id_producto,
                INSERTED.nombre,
                INSERTED.estado
            WHERE id_producto = @id_producto
              AND estado = 1;
        `);

    return resultado.recordset[0] || null;
}
async function registrarConsumoProducto(idCita, idProducto, cantidad) {

    const pool = await poolPromise;

    const transaction = new sql.Transaction(pool);

    try {

        await transaction.begin();


        // ========================================
        // 1. OBTENER PRODUCTO
        // ========================================
        const resultadoProducto = await transaction.request()
            .input("id_producto", sql.Int, idProducto)
            .query(`
                SELECT
                    id_producto,
                    nombre,
                    precio,
                    stock
                FROM productos WITH (UPDLOCK, ROWLOCK)
                WHERE id_producto = @id_producto
                  AND estado = 1;
            `);


        if (resultadoProducto.recordset.length === 0) {

            await transaction.rollback();

            return {
                error: "PRODUCTO_NO_ENCONTRADO"
            };
        }


        const producto = resultadoProducto.recordset[0];

        const stockAnterior = producto.stock;


        // ========================================
        // 2. VERIFICAR STOCK
        // ========================================
        if (stockAnterior < cantidad) {

            await transaction.rollback();

            return {
                error: "STOCK_INSUFICIENTE",
                stock_disponible: stockAnterior
            };
        }


        const stockNuevo = stockAnterior - cantidad;

        const subtotal = producto.precio * cantidad;


        // ========================================
        // 3. REGISTRAR CONSUMO (Corregido)
        // ========================================
        await transaction.request()
            .input("id_cita", sql.Int, idCita)
            .input("id_producto", sql.Int, idProducto)
            .input("cantidad", sql.Int, cantidad)
            .input("precio_unitario", sql.Decimal(10, 2), producto.precio)
            .query(`
                INSERT INTO consumo_productos
                (
                    id_cita,
                    id_producto,
                    cantidad,
                    precio_unitario,
                    fecha_consumo
                )
                VALUES
                (
                    @id_cita,
                    @id_producto,
                    @cantidad,
                    @precio_unitario,
                    SYSDATETIME()
                );
            `);


        // ========================================
        // 4. ACTUALIZAR STOCK
        // ========================================
        await transaction.request()
            .input("id_producto", sql.Int, idProducto)
            .input("stock_nuevo", sql.Int, stockNuevo)
            .query(`
                UPDATE productos
                SET stock = @stock_nuevo
                WHERE id_producto = @id_producto;
            `);


        // ========================================
        // 5. REGISTRAR MOVIMIENTO
        // ========================================
        await transaction.request()
            .input("id_producto", sql.Int, idProducto)
            .input("tipo_movimiento", sql.VarChar(20), "SALIDA")
            .input("cantidad", sql.Int, cantidad)
            .input("stock_anterior", sql.Int, stockAnterior)
            .input("stock_nuevo", sql.Int, stockNuevo)
            .input("motivo", sql.VarChar(200), "Consumo en servicio")
            .input("id_cita", sql.Int, idCita)
            .input("usuario_responsable", sql.Int, null)
            .query(`
                INSERT INTO movimientos_inventario
                (
                    id_producto,
                    tipo_movimiento,
                    cantidad,
                    stock_anterior,
                    stock_nuevo,
                    motivo,
                    id_cita,
                    fecha_movimiento,
                    usuario_responsable
                )
                VALUES
                (
                    @id_producto,
                    @tipo_movimiento,
                    @cantidad,
                    @stock_anterior,
                    @stock_nuevo,
                    @motivo,
                    @id_cita,
                    SYSDATETIME(),
                    @usuario_responsable
                );
            `);


        // ========================================
        // 6. CONFIRMAR TRANSACCIÓN
        // ========================================
        await transaction.commit();


        return {
            id_cita: idCita,
            id_producto: producto.id_producto,
            producto: producto.nombre,
            cantidad: cantidad,
            precio_unitario: producto.precio,
            subtotal: subtotal,
            stock_anterior: stockAnterior,
            stock_nuevo: stockNuevo
        };


    } catch (error) {

        await transaction.rollback();

        throw error;
    }
}
// ========================================
// OBTENER INVENTARIO ACTUAL
// ========================================
async function obtenerInventario() {

    const pool = await poolPromise;

    const resultado = await pool.request().query(`
        SELECT
            id_producto,
            nombre,
            precio,
            stock,
            estado
        FROM productos
        WHERE estado = 1
        ORDER BY nombre;
    `);

    return resultado.recordset;
}
// ========================================
// OBTENER MOVIMIENTOS DE INVENTARIO
// ========================================
async function obtenerMovimientosInventario() {

    const pool = await poolPromise;

    const resultado = await pool.request().query(`
        SELECT
            m.id_movimiento,
            m.id_producto,
            p.nombre AS producto,
            m.tipo_movimiento,
            m.cantidad,
            m.stock_anterior,
            m.stock_nuevo,
            m.motivo,
            m.id_cita,
            m.fecha_movimiento,
            m.usuario_responsable
        FROM movimientos_inventario m
        INNER JOIN productos p
            ON p.id_producto = m.id_producto
        ORDER BY m.fecha_movimiento DESC;
    `);

    return resultado.recordset;
}
// ========================================
// OBTENER MOVIMIENTOS DE UN PRODUCTO
// ========================================
async function obtenerMovimientosProducto(idProducto) {

    const pool = await poolPromise;

    const resultado = await pool.request()
        .input("id_producto", sql.Int, idProducto)
        .query(`
            SELECT
                m.id_movimiento,
                m.id_producto,
                p.nombre AS producto,
                m.tipo_movimiento,
                m.cantidad,
                m.stock_anterior,
                m.stock_nuevo,
                m.motivo,
                m.id_cita,
                m.fecha_movimiento,
                m.usuario_responsable
            FROM movimientos_inventario m
            INNER JOIN productos p
                ON p.id_producto = m.id_producto
            WHERE m.id_producto = @id_producto
            ORDER BY m.fecha_movimiento DESC;
        `);

    return resultado.recordset;
}
// ========================================
// OBTENER PRODUCTOS CONSUMIDOS POR CITA
// ========================================
async function obtenerConsumosPorCita(idCita) {

    const pool = await poolPromise;

    const resultado = await pool.request()
        .input("id_cita", sql.Int, idCita)
        .query(`
            SELECT
                cp.id_consumo,
                cp.id_cita,
                cp.id_producto,
                p.nombre AS producto,
                cp.cantidad,
                cp.precio_unitario,
                (cp.cantidad * cp.precio_unitario) AS subtotal,
                cp.fecha_consumo
            FROM consumo_productos cp
            INNER JOIN productos p
                ON p.id_producto = cp.id_producto
            WHERE cp.id_cita = @id_cita
            ORDER BY cp.fecha_consumo ASC;
        `);

    return resultado.recordset;
}
module.exports = {
    obtenerProductos,
    crearProducto,
    aumentarStock,
    actualizarProducto,
    desactivarProducto,
    registrarConsumoProducto,
    obtenerInventario,
    obtenerMovimientosInventario,
    obtenerMovimientosProducto,
    obtenerConsumosPorCita
};