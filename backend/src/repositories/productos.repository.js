const { sql, poolPromise } = require("../config/database");

const camposRequeridos = [
    ["nombre", sql.VarChar(150)],
    ["descripcion", sql.VarChar(500)],
    ["precio", sql.Decimal(10, 2)],
    ["imagen_url", sql.VarChar(sql.MAX)]
];
const camposOpcionales = [
    ["fecha_vencimiento", sql.Date, "date"],
    ["precio_proveedor", sql.Decimal(10, 2), "decimal(10,2)"],
    ["nombre_proveedor", sql.VarChar(150), "varchar(150)"],
    ["id_categoria", sql.Int, "int"]
];
let capacidadesPendientes;

function obtenerCapacidadesProductos() {
    if (!capacidadesPendientes) {
        capacidadesPendientes = poolPromise.then(async (pool) => {
            const resultado = await pool.request().query(`
                SELECT name FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.productos');
            `);
            const columnas = new Set(resultado.recordset.map(({ name }) => name));
            return Object.fromEntries(camposOpcionales.map(([nombre]) => [nombre, columnas.has(nombre)]));
        }).catch((error) => {
            capacidadesPendientes = undefined;
            throw error;
        });
    }
    return capacidadesPendientes;
}

function columnasProducto(capacidades, prefijo = "") {
    const fijas = ["id_producto", "nombre", "descripcion", "precio", "stock", "imagen_url", "estado", "fecha_registro"];
    return [...fijas.map((campo) => prefijo + campo), ...camposOpcionales.map(([nombre, , tipo]) =>
        capacidades[nombre] ? prefijo + nombre : `CAST(NULL AS ${tipo}) AS ${nombre}`
    )].join(", ");
}

async function obtenerProductos(incluirInactivos = false) {
    const pool = await poolPromise;
    const capacidades = await obtenerCapacidadesProductos();
    const resultado = await pool.request().input("incluir_inactivos", sql.Bit, incluirInactivos).query(`
        SELECT ${columnasProducto(capacidades)}
        FROM productos WHERE estado = 1 OR @incluir_inactivos = 1 ORDER BY estado DESC,nombre;
    `);
    return resultado.recordset;
}

async function obtenerCatalogoTienda(id = null, filtro = "") {
    const pool = await poolPromise;
    const { recordset: esquema } = await pool.request().query(`
        SELECT CASE WHEN COL_LENGTH(N'dbo.productos', N'id_categoria') IS NOT NULL
            AND OBJECT_ID(N'dbo.producto_categorias', N'U') IS NOT NULL THEN 1 ELSE 0 END AS categorias;
    `);
    const categorias = esquema[0].categorias === 1;
    const { recordset } = await pool.request()
        .input("id", sql.Int, id)
        .input("filtro", sql.NVarChar(100), filtro)
        .query(`
            SELECT p.id_producto, p.nombre, p.descripcion, p.precio, p.imagen_url,
                CAST(CASE WHEN p.stock > 0 AND p.precio > 0 THEN 1 ELSE 0 END AS bit) AS disponible,
                ${categorias ? "c.nombre AS categoria, c.slug AS categoria_slug" :
                    "CAST(NULL AS nvarchar(100)) AS categoria, CAST(NULL AS varchar(100)) AS categoria_slug"}
            FROM dbo.productos p
            ${categorias ? "LEFT JOIN dbo.producto_categorias c ON c.id_categoria = p.id_categoria AND c.activa = 1" : ""}
            WHERE p.estado = 1 AND (@id IS NULL OR p.id_producto = @id)
                AND (@filtro = N'' OR CHARINDEX(@filtro, p.nombre COLLATE Latin1_General_100_CI_AI) > 0
                    OR CHARINDEX(@filtro, p.descripcion COLLATE Latin1_General_100_CI_AI) > 0
                    ${categorias ? "OR CHARINDEX(@filtro, c.nombre COLLATE Latin1_General_100_CI_AI) > 0" : ""})
            ORDER BY p.nombre, p.id_producto;
        `);
    return { categorias, productos: recordset };
}

async function cotizarTienda(lineas, limiteDemo = null) {
    const pool = await poolPromise;
    const peticion = pool.request().input("limite", sql.Int, limiteDemo);
    const parametros = lineas.map(({ id_producto }, i) => {
        peticion.input("id" + i, sql.Int, id_producto);
        return "@id" + i;
    });
    const { recordset } = await peticion.query(`
        SELECT p.id_producto, p.nombre, p.precio, p.imagen_url, p.estado,
          CASE WHEN @limite IS NULL THEN p.stock ELSE @limite - COALESCE((
            SELECT SUM(CONVERT(bigint,d.cantidad)) FROM dbo.tienda_pedido_detalles d
            JOIN dbo.tienda_pedidos t ON t.id_pedido=d.id_pedido
            WHERE d.id_producto=p.id_producto AND t.numero LIKE 'D-%' AND t.estado<>'CANCELADO'
          ),0) END stock
        FROM dbo.productos p WHERE p.id_producto IN (${parametros.join(", ")});
    `);
    const productos = new Map(recordset.map((p) => [p.id_producto, p]));
    return lineas.map(({ id_producto, cantidad }) => {
        const p = productos.get(id_producto);
        if (!p?.estado || p.precio <= 0) return { id_producto, cantidad, disponible: false };
        return {
            id_producto, cantidad, nombre: p.nombre, precio: p.precio, imagen_url: p.imagen_url,
            disponible: p.stock >= cantidad
        };
    });
}

async function guardarProducto(datos, idProducto = null) {
    const pool = await poolPromise;
    const capacidades = await obtenerCapacidadesProductos();
    const opcionalesNoSoportados = camposOpcionales.filter(([nombre]) =>
        !capacidades[nombre] && datos[nombre] !== null && datos[nombre] !== undefined && datos[nombre] !== ""
    );
    if (opcionalesNoSoportados.length) {
        const error = new Error("El esquema actual no permite guardar: " + opcionalesNoSoportados.map(([nombre]) => nombre).join(", ") + ".");
        error.code = "PRODUCTO_CAMPO_NO_DISPONIBLE";
        throw error;
    }

    const campos = [...camposRequeridos, ...camposOpcionales.filter(([nombre]) =>
        capacidades[nombre] && (nombre !== "id_categoria" || Object.hasOwn(datos, nombre)))];
    if (idProducto === null) campos.push(["stock", sql.Int]);
    const peticion = pool.request();
    for (const [nombre, tipo] of campos) peticion.input(nombre, tipo, datos[nombre] ?? null);
    const salida = columnasProducto(capacidades, "INSERTED.");
    const nombres = campos.map(([nombre]) => nombre);
    if (idProducto === null) {
        const resultado = await peticion.query(`
            INSERT INTO productos (${nombres.join(", ")}, estado, fecha_registro)
            OUTPUT ${salida}
            VALUES (${nombres.map((nombre) => "@" + nombre).join(", ")}, 1, SYSDATETIME());
        `);
        return resultado.recordset[0];
    }

    const resultado = await peticion.input("id_producto", sql.Int, idProducto).query(`
        UPDATE productos SET ${nombres.map((nombre) => nombre + " = @" + nombre).join(", ")}
        OUTPUT ${salida}
        WHERE id_producto = @id_producto AND estado = 1;
    `);
    return resultado.recordset[0] || null;
}

const crearProducto = (datos) => guardarProducto(datos);
const actualizarProducto = (id, datos) => guardarProducto(datos, id);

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
async function cambiarDisponibilidadProducto(idProducto, activo) {

    const pool = await poolPromise;

    const resultado = await pool.request()
        .input("id_producto", sql.Int, idProducto)
        .input("activo", sql.Bit, activo)
        .query(`
            UPDATE productos
            SET estado = @activo
            OUTPUT
                INSERTED.id_producto,
                INSERTED.nombre,
                INSERTED.estado
            WHERE id_producto = @id_producto AND estado <> @activo;
        `);

    return resultado.recordset[0] || null;
}
const desactivarProducto = (id) => cambiarDisponibilidadProducto(id, false);
const reactivarProducto = (id) => cambiarDisponibilidadProducto(id, true);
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
            m.id_pedido,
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
                m.id_pedido,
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
    obtenerCatalogoTienda,
    cotizarTienda,
    obtenerCapacidadesProductos,
    obtenerProductos,
    crearProducto,
    aumentarStock,
    actualizarProducto,
    desactivarProducto,
    reactivarProducto,
    registrarConsumoProducto,
    obtenerInventario,
    obtenerMovimientosInventario,
    obtenerMovimientosProducto,
    obtenerConsumosPorCita
};
