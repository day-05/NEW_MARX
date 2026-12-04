const productosRepository = require("../repositories/productos.repository");

function categoriaProducto(datos) {
    if (datos.id_categoria === undefined) return {};
    if (datos.id_categoria === "" || datos.id_categoria === null) return { id_categoria: null };
    const id = Number(datos.id_categoria);
    if (!/^\d+$/.test(String(datos.id_categoria)) || !Number.isInteger(id) || id < 1 || id > 2147483647) {
        throw Object.assign(new Error("La categoría del producto no es válida."), { code: "PRODUCTO_CAMPO_NO_DISPONIBLE" });
    }
    return { id_categoria: id };
}

async function obtenerProductos(req, res) {
    try {

        const productos = await productosRepository.obtenerProductos(true);
        const capacidades = await productosRepository.obtenerCapacidadesProductos();

        res.json({
            ok: true,
            total: productos.length,
            datos: productos,
            capacidades
        });

    } catch (error) {

        console.error("Error al obtener productos:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener los productos"
        });
    }
}
async function obtenerProductosAtencion(req, res) {
    try {
        const productos = await productosRepository.obtenerProductos();
        const datos = productos.map(({ id_producto, nombre, precio, stock }) => ({ id_producto, nombre, precio, stock }));
        return res.json({ ok: true, datos, total: datos.length });
    } catch {
        return res.status(503).json({ ok: false, mensaje: "No pudimos cargar los productos de atención." });
    }
}

async function crearProducto(req, res) {
    try {

        const { nombre, descripcion, precio, stock,fecha_vencimiento,precio_proveedor, nombre_proveedor, imagen_url } = req.body;
        const precioProveedorNum = precio_proveedor ? Number(precio_proveedor) : null;

        // (Opcional) Validación si deseas que el precio de proveedor no sea negativo
        if (precioProveedorNum !== null && (isNaN(precioProveedorNum) || precioProveedorNum < 0)) {
            return res.status(400).json({ ok: false, mensaje: "El precio del proveedor no es válido" });
        }

        // Validaciones
        if (!nombre || nombre.trim() === "") {
            return res.status(400).json({
                ok: false,
                mensaje: "El nombre del producto es obligatorio"
            });
        }

        if (precio === undefined || precio === null || precio === "") {
            return res.status(400).json({
                ok: false,
                mensaje: "El precio es obligatorio"
            });
        }

        if (stock === undefined || stock === null || stock === "") {
            return res.status(400).json({
                ok: false,
                mensaje: "El stock es obligatorio"
            });
        }


        const precioNumero = Number(precio);
        const stockNumero = Number(stock);


        if (isNaN(precioNumero) || precioNumero < 0) {
            return res.status(400).json({
                ok: false,
                mensaje: "El precio no es válido"
            });
        }


        if (!Number.isInteger(stockNumero) || stockNumero < 0) {
            return res.status(400).json({
                ok: false,
                mensaje: "El stock debe ser un número entero mayor o igual a 0"
            });
        }


        const producto = await productosRepository.crearProducto({
            nombre: nombre.trim(),
            descripcion: descripcion ? descripcion.trim() : null,
            precio: precioNumero,
            stock: stockNumero,
            fecha_vencimiento: fecha_vencimiento ? fecha_vencimiento.trim() : null,
            precio_proveedor: precioProveedorNum, // ➕ NUEVO
            nombre_proveedor: nombre_proveedor ? nombre_proveedor.trim() : null, // ➕ NUEVO
            imagen_url: imagen_url ? imagen_url.trim() : null,
            ...categoriaProducto(req.body)
        });


        res.status(201).json({
            ok: true,
            mensaje: "Producto creado correctamente",
            datos: producto
        });


    } catch (error) {

        if (error.code === "PRODUCTO_CAMPO_NO_DISPONIBLE") {
            return res.status(422).json({ ok: false, mensaje: error.message });
        }
        if (error.number === 547) return res.status(422).json({ ok: false, mensaje: "Revisa la categoría y los datos del producto." });
        console.error("Error al crear producto:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error al crear el producto"
        });
    }
}
async function aumentarStock(req, res) {
    try {
        const idProducto = Number(req.params.id);
        const { cantidad, motivo } = req.body;

        if (!Number.isInteger(idProducto) || idProducto <= 0) {
            return res.status(400).json({
                ok: false,
                mensaje: "El ID del producto no es válido"
            });
        }

        const cantidadNumero = Number(cantidad);
        if (!Number.isInteger(cantidadNumero) || cantidadNumero <= 0) {
            return res.status(400).json({
                ok: false,
                mensaje: "La cantidad debe ser un número entero mayor que 0"
            });
        }

        const resultado = await productosRepository.aumentarStock(
            idProducto,
            cantidadNumero,
            motivo ? motivo.trim() : null
        );

        if (!resultado) {
            return res.status(404).json({
                ok: false,
                mensaje: "Producto no encontrado o está desactivado"
            });
        }

        res.json({
            ok: true,
            mensaje: "Stock aumentado correctamente",
            datos: resultado
        });

    } catch (error) {
        console.error("Error al aumentar stock:", error);
        res.status(500).json({
            ok: false,
            mensaje: "Error al aumentar el stock"
        });
    }
}
async function actualizarProducto(req, res) {

    try {

        const idProducto = Number(req.params.id);

        const {
            nombre,
            descripcion,
            precio,
            fecha_vencimiento,
            precio_proveedor, // ➕ NUEVO
            nombre_proveedor, // ➕ NUEVO
            imagen_url
        } = req.body;


        if (!Number.isInteger(idProducto) || idProducto <= 0) {

            return res.status(400).json({
                ok: false,
                mensaje: "El ID del producto no es válido"
            });
        }


        if (!nombre || nombre.trim() === "") {

            return res.status(400).json({
                ok: false,
                mensaje: "El nombre del producto es obligatorio"
            });
        }


        const precioNumero = Number(precio);

        if (isNaN(precioNumero) || precioNumero < 0) {

            return res.status(400).json({
                ok: false,
                mensaje: "El precio no es válido"
            });
        }
        const precioProveedorNum = precio_proveedor ? Number(precio_proveedor) : null;


        const producto =
            await productosRepository.actualizarProducto(
                idProducto,
                {
                    nombre: nombre.trim(),
                    descripcion: descripcion
                        ? descripcion.trim()
                        : null,
                    precio: precioNumero,
                    fecha_vencimiento: fecha_vencimiento // ➕ NUEVO
                    ? fecha_vencimiento.trim()
                    : null,
                    precio_proveedor: precioProveedorNum, // ➕ NUEVO
                    nombre_proveedor: nombre_proveedor ? nombre_proveedor.trim() : null,
                    imagen_url: imagen_url
                        ? imagen_url.trim()
                        : null,
                    ...categoriaProducto(req.body)
                }
            );


        if (!producto) {

            return res.status(404).json({
                ok: false,
                mensaje: "Producto no encontrado o está desactivado"
            });
        }


        res.json({
            ok: true,
            mensaje: "Producto actualizado correctamente",
            datos: producto
        });


    } catch (error) {

        if (error.code === "PRODUCTO_CAMPO_NO_DISPONIBLE") {
            return res.status(422).json({ ok: false, mensaje: error.message });
        }
        if (error.number === 547) return res.status(422).json({ ok: false, mensaje: "Revisa la categoría y los datos del producto." });
        console.error("Error al actualizar producto:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error al actualizar el producto"
        });
    }
}
async function desactivarProducto(req, res) {

    try {

        const idProducto = Number(req.params.id);


        if (!Number.isInteger(idProducto) || idProducto <= 0) {

            return res.status(400).json({
                ok: false,
                mensaje: "El ID del producto no es válido"
            });
        }


        const producto =
            await productosRepository.desactivarProducto(
                idProducto
            );


        if (!producto) {

            return res.status(404).json({
                ok: false,
                mensaje: "Producto no encontrado o ya está desactivado"
            });
        }


        res.json({
            ok: true,
            mensaje: "Producto desactivado correctamente",
            datos: producto
        });


    } catch (error) {

        console.error("Error al desactivar producto:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error al desactivar el producto"
        });
    }
}
async function reactivarProducto(req, res) {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
        return res.status(400).json({ ok: false, mensaje: "El ID del producto no es válido." });
    }
    try {
        const datos = await productosRepository.reactivarProducto(id);
        if (!datos) return res.status(404).json({ ok: false, mensaje: "El producto no existe o ya está activo." });
        return res.json({ ok: true, datos });
    } catch {
        return res.status(503).json({ ok: false, mensaje: "No pudimos reactivar el producto." });
    }
}

async function registrarConsumoProducto(req, res) {

    try {

        const idCita = Number(req.body.id_cita);
        const idProducto = Number(req.body.id_producto);
        const cantidad = Number(req.body.cantidad);


        // ========================================
        // VALIDAR CITA
        // ========================================
        if (!Number.isInteger(idCita) || idCita <= 0) {

            return res.status(400).json({
                ok: false,
                mensaje: "El ID de la cita no es válido"
            });
        }


        // ========================================
        // VALIDAR PRODUCTO
        // ========================================
        if (!Number.isInteger(idProducto) || idProducto <= 0) {

            return res.status(400).json({
                ok: false,
                mensaje: "El ID del producto no es válido"
            });
        }


        // ========================================
        // VALIDAR CANTIDAD
        // ========================================
        if (!Number.isInteger(cantidad) || cantidad <= 0) {

            return res.status(400).json({
                ok: false,
                mensaje: "La cantidad debe ser un número entero mayor que 0"
            });
        }


        const resultado =
            await productosRepository.registrarConsumoProducto(
                idCita,
                idProducto,
                cantidad
            );


        // ========================================
        // PRODUCTO NO ENCONTRADO
        // ========================================
        if (resultado.error === "PRODUCTO_NO_ENCONTRADO") {

            return res.status(404).json({
                ok: false,
                mensaje: "Producto no encontrado o está desactivado"
            });
        }


        // ========================================
        // STOCK INSUFICIENTE
        // ========================================
        if (resultado.error === "STOCK_INSUFICIENTE") {

            return res.status(400).json({
                ok: false,
                mensaje: "Stock insuficiente",
                stock_disponible: resultado.stock_disponible
            });
        }


        res.status(201).json({
            ok: true,
            mensaje: "Consumo registrado correctamente",
            datos: resultado
        });


    } catch (error) {

        console.error("Error al registrar consumo:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error al registrar el consumo del producto"
        });
    }
}
// ================================
// OBTENER INVENTARIO
// ================================
async function obtenerInventario(req, res) {

    try {

        const inventario =
            await productosRepository.obtenerInventario();

        res.json({
            ok: true,
            total: inventario.length,
            datos: inventario
        });

    } catch (error) {

        console.error("Error al obtener inventario:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener el inventario"
        });
    }
}


// ================================
// OBTENER MOVIMIENTOS
// ================================
async function obtenerMovimientosInventario(req, res) {

    try {

        const movimientos =
            await productosRepository.obtenerMovimientosInventario();

        res.json({
            ok: true,
            total: movimientos.length,
            datos: movimientos
        });

    } catch (error) {

        console.error("Error al obtener movimientos:", error);

        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener los movimientos"
        });
    }
}


// ================================
// MOVIMIENTOS DE UN PRODUCTO
// ================================
async function obtenerMovimientosProducto(req, res) {

    try {

        const idProducto = Number(req.params.id);

        if (!Number.isInteger(idProducto) || idProducto <= 0) {

            return res.status(400).json({
                ok: false,
                mensaje: "El ID del producto no es válido"
            });
        }


        const movimientos =
            await productosRepository.obtenerMovimientosProducto(
                idProducto
            );

        res.json({
            ok: true,
            total: movimientos.length,
            datos: movimientos
        });

    } catch (error) {

        console.error(
            "Error al obtener movimientos del producto:",
            error
        );

        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener los movimientos del producto"
        });
    }
}
// ========================================
// OBTENER CONSUMOS DE UNA CITA
// ========================================
async function obtenerConsumosPorCita(req, res) {

    try {

        const idCita = Number(req.params.idCita);

        if (!Number.isInteger(idCita) || idCita <= 0) {

            return res.status(400).json({
                ok: false,
                mensaje: "El ID de la cita no es válido"
            });

        }

        const consumos =
            await productosRepository.obtenerConsumosPorCita(
                idCita
            );

        res.json({
            ok: true,
            total: consumos.length,
            datos: consumos
        });

    } catch (error) {

        console.error(
            "Error al obtener productos consumidos:",
            error
        );

        res.status(500).json({
            ok: false,
            mensaje: "Error al obtener los productos consumidos"
        });
    }
}
module.exports = {
    reactivarProducto,
    obtenerProductosAtencion,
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
