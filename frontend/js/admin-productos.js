const API_URL = "http://localhost:3000/api/productos";
let productosAdmin = [];
let productoEditando = null;

document.addEventListener("DOMContentLoaded", () => {
    configurarFormulario();
    configurarFormularioStock();
    cargarProductos();
});

// ========================================================
// CONFIGURACIÓN DE FORMULARIOS Y EVENTOS
// ========================================================

function configurarFormulario() {
    const formulario = document.getElementById("formulario-producto");
    if (!formulario) return;

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const nombre = document.getElementById("nombre").value.trim();
        const descripcion = document.getElementById("descripcion").value.trim();
        const precio = Number(document.getElementById("precio").value);
        const stock = Number(document.getElementById("stock").value);
        const fecha_vencimiento = document.getElementById("fecha_vencimiento").value.trim();
        const precio_proveedor = Number(document.getElementById("precio_proveedor").value) || null; // ➕ NUEVO
        const nombre_proveedor = document.getElementById("nombre_proveedor").value.trim(); // ➕ NUEVO
        const imagen_url = document.getElementById("imagen_url").value.trim();

        // VALIDACIONES PREVIAS
        if (!nombre) {
            mostrarMensaje("⚠️ Ingrese el nombre del producto.");
            return;
        }

        if (isNaN(precio) || precio < 0) {
            mostrarMensaje("⚠️ Ingrese un precio válido.");
            return;
        }

        if (isNaN(stock) || stock < 0) {
            mostrarMensaje("⚠️ El stock no puede ser un valor negativo.");
            return;
        }

        const datos = {
            nombre,
            descripcion: descripcion || null,
            precio,
            stock,
            fecha_vencimiento: fecha_vencimiento || null,
            precio_proveedor, // ➕ NUEVO
            nombre_proveedor: nombre_proveedor || null, // ➕ NUEVO
            imagen_url: imagen_url || null
        };

        try {
            mostrarMensaje("⏳ Guardando producto...", true);

            const url = productoEditando ? `${API_URL}/${productoEditando}` : API_URL;
            const metodo = productoEditando ? "PUT" : "POST";

            const respuesta = await fetch(url, {
                method: metodo,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(datos)
            });

            const resultado = await respuesta.json();

            if (!respuesta.ok) {
                mostrarMensaje(resultado.mensaje || "❌ Ocurrió un error al guardar.");
                return;
            }

            const mensajeExito = productoEditando
                ? "✅ Producto actualizado correctamente."
                : "✅ Producto creado correctamente.";

            mostrarMensaje(mensajeExito, true);
            limpiarFormulario();
            cargarProductos();

        } catch (error) {
            console.error("Error al guardar producto:", error);
            mostrarMensaje("❌ No se pudo conectar con el servidor.");
        }
    });

    const btnCancelar = document.getElementById("btn-cancelar");
    if (btnCancelar) {
        btnCancelar.addEventListener("click", () => {
            limpiarFormulario();
        });
    }
}

function configurarFormularioStock() {
    const formStock = document.getElementById("formularioStock");
    if (!formStock) return;

    formStock.addEventListener("submit", async function (e) {
        e.preventDefault();

        const idProducto = document.getElementById("stockProductoId").value;
        const cantidad = Number(document.getElementById("stockCantidad").value);
        const motivo = document.getElementById("stockMotivo").value.trim();
        const mensaje = document.getElementById("mensajeStock");

        if (isNaN(cantidad) || cantidad < 1) {
            mensaje.textContent = "⚠️ La cantidad debe ser mayor a 0.";
            return;
        }

        if (!motivo) {
            mensaje.textContent = "⚠️ Debes ingresar un motivo.";
            return;
        }

        try {
            const respuesta = await fetch(`${API_URL}/${idProducto}/stock`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ cantidad, motivo })
            });

            const datos = await respuesta.json();

            if (!respuesta.ok) {
                mensaje.textContent = datos.mensaje || "❌ No se pudo aumentar el stock.";
                return;
            }

            cerrarModalStock();
            await cargarProductos();
            alert("✅ Stock actualizado correctamente.");
        } catch (error) {
            console.error("Error al actualizar stock:", error);
            mensaje.textContent = "❌ Error de conexión con el servidor.";
        }
    });
}

// ========================================================
// CARGAR Y MOSTRAR PRODUCTOS
// ========================================================

async function cargarProductos() {
    try {
        const respuesta = await fetch(API_URL);
        const resultado = await respuesta.json();

        if (!respuesta.ok || !resultado.ok) {
            mostrarMensaje("❌ No se pudieron cargar los productos.");
            return;
        }

        productosAdmin = resultado.datos || [];
        mostrarProductos(productosAdmin);
        verificarStockBajo();
    } catch (error) {
        console.error("Error cargando productos:", error);
        document.getElementById("lista-productos").innerHTML = `
            <p>❌ Error al cargar los productos.</p>
        `;
    }
}

function mostrarProductos(productos) {
    const contenedor = document.getElementById("lista-productos");
    if (!contenedor) return;

    if (!productos || productos.length === 0) {
        contenedor.innerHTML = `<p>No hay productos registrados.</p>`;
        return;
    }

    contenedor.innerHTML = "";

    productos.forEach(producto => {
        const tarjeta = document.createElement("div");
        tarjeta.className = "tarjeta-producto";

        let imagen = "";
        if (producto.imagen_url) {
            imagen = `<img src="${producto.imagen_url}" class="imagen-producto" alt="${producto.nombre}">`;
        }

        // Formatear y preparar la fecha de vencimiento si existe
        let textoVencimiento = "";
        if (producto.fecha_vencimiento) {
            const fechaFormateada = producto.fecha_vencimiento.split('T')[0];
            textoVencimiento = `<p class="vencimiento">📅 Vence: ${fechaFormateada}</p>`;
        } else {
            textoVencimiento = `<p class="vencimiento" style="color: #888;">📅 Vence: Sin fecha</p>`;
        }

        // Preparar el texto del proveedor y precio de costo si existe
        let textoProveedor = producto.nombre_proveedor 
            ? `<p class="proveedor">🏭 Proveedor: ${producto.nombre_proveedor} (Costo: S/ ${Number(producto.precio_proveedor || 0).toFixed(2)})</p>` 
            : `<p class="proveedor" style="color: #888;">🏭 Proveedor: No registrado</p>`;

        tarjeta.innerHTML = `
            ${imagen}
            <h3>${producto.nombre}</h3>
            <p>${producto.descripcion || "Sin descripción"}</p>
            <p><strong>Precio Venta:</strong> S/ ${Number(producto.precio).toFixed(2)}</p>
            <p class="stock">📦 Stock: ${producto.stock}</p>
            ${textoVencimiento}
            ${textoProveedor} <!-- ➕ ¡ESTA LÍNEA FALTABA AGREGAR AQUÍ! -->
            
            <div class="botones-producto">
                <button class="btn-editar" onclick="editarProducto(${producto.id_producto})">✏️ Editar</button>
                <button class="btn-stock" onclick="aumentarStock(${producto.id_producto})">➕ Stock</button>
                <button class="btn-movimientos" onclick="verMovimientos(${producto.id_producto})">📋 Movimientos</button>
                <button class="btn-desactivar" onclick="desactivarProducto(${producto.id_producto})">🚫 Desactivar</button>
            </div>
        `;
        contenedor.appendChild(tarjeta);
    });
}

// ========================================================
// ACCIONES DE PRODUCTO (EDITAR / DESACTIVAR)
// ========================================================

function editarProducto(idProducto) {
    const producto = productosAdmin.find(p => Number(p.id_producto) === Number(idProducto));

    if (!producto) {
        alert("❌ Producto no encontrado");
        return;
    }

    document.getElementById("nombre").value = producto.nombre || "";
    document.getElementById("descripcion").value = producto.descripcion || "";
    document.getElementById("precio").value = producto.precio;
    document.getElementById("stock").value = producto.stock;
    document.getElementById("fecha_vencimiento").value = producto.fecha_vencimiento ? producto.fecha_vencimiento.split('T')[0] : "";
    document.getElementById("precio_proveedor").value = producto.precio_proveedor ?? "";
    document.getElementById("nombre_proveedor").value = producto.nombre_proveedor || "";
    document.getElementById("imagen_url").value = producto.imagen_url || "";

    productoEditando = producto.id_producto;

    const titulo = document.getElementById("titulo-formulario");
    if (titulo) titulo.textContent = "✏️ Editar producto";

    const btnCancelar = document.getElementById("btn-cancelar");
    if (btnCancelar) btnCancelar.style.display = "inline-block";

    window.scrollTo({ top: 0, behavior: "smooth" });
}

async function desactivarProducto(idProducto) {
    const producto = productosAdmin.find(p => Number(p.id_producto) === Number(idProducto));
    const nombreProducto = producto ? producto.nombre : "este producto";

    const confirmar = confirm(`⚠️ ¿Deseas desactivar "${nombreProducto}"?`);
    if (!confirmar) return;

    try {
        const respuesta = await fetch(`${API_URL}/${idProducto}`, {
            method: "DELETE"
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            alert(resultado.mensaje || "❌ No se pudo desactivar el producto");
            return;
        }

        alert("✅ Producto desactivado correctamente");
        cargarProductos();
    } catch (error) {
        console.error("Error al desactivar producto:", error);
        alert("❌ No se pudo conectar con el servidor");
    }
}

// ========================================================
// MODAL: AUMENTAR STOCK
// ========================================================

function aumentarStock(id) {
    const producto = productosAdmin.find(p => Number(p.id_producto) === Number(id));

    if (!producto) {
        alert("❌ Producto no encontrado.");
        return;
    }

    document.getElementById("stockProductoId").value = producto.id_producto;
    document.getElementById("stockProductoNombre").textContent = producto.nombre;
    document.getElementById("stockCantidad").value = "";
    document.getElementById("stockMotivo").value = "";
    document.getElementById("mensajeStock").textContent = "";

    document.getElementById("modalStock").classList.add("activo");
    document.getElementById("stockCantidad").focus();
}

function cerrarModalStock() {
    document.getElementById("modalStock").classList.remove("activo");
}

// ========================================================
// MODAL: HISTORIAL DE MOVIMIENTOS
// ========================================================

async function verMovimientos(id) {
    const producto = productosAdmin.find(p => Number(p.id_producto) === Number(id));

    if (!producto) return;

    document.getElementById("movimientosProductoNombre").textContent = producto.nombre;
    const tbody = document.getElementById("tablaMovimientosBody");
    const mensaje = document.getElementById("mensajeMovimientos");

    tbody.innerHTML = "";
    mensaje.textContent = "⏳ Cargando movimientos...";

    document.getElementById("modalMovimientos").classList.add("activo");

    try {
        const respuesta = await fetch(`${API_URL}/${id}/movimientos`);
        const resultado = await respuesta.json();

        if (!respuesta.ok || !resultado.ok) {
            mensaje.textContent = resultado.mensaje || "❌ No se pudieron obtener los movimientos.";
            return;
        }

        mensaje.textContent = "";
        const listaMovimientos = resultado.datos || [];

        if (listaMovimientos.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align:center;">No existen movimientos registrados.</td>
                </tr>
            `;
            return;
        }

        listaMovimientos.forEach(movimiento => {
            const fila = document.createElement("tr");

            const fecha = movimiento.fecha_movimiento
                ? new Date(movimiento.fecha_movimiento).toLocaleString("es-PE")
                : "-";

            fila.innerHTML = `
                <td>${fecha}</td>
                <td>${movimiento.tipo_movimiento || "-"}</td>
                <td>${movimiento.cantidad || 0}</td>
                <td>${movimiento.stock_anterior ?? "-"}</td>
                <td>${movimiento.stock_nuevo ?? "-"}</td>
                <td>${movimiento.motivo || "-"}</td>
            `;

            tbody.appendChild(fila);
        });

    } catch (error) {
        console.error("Error al obtener movimientos:", error);
        mensaje.textContent = "❌ Error de conexión con el servidor.";
    }
}

function cerrarModalMovimientos() {
    document.getElementById("modalMovimientos").classList.remove("activo");
}

// ========================================================
// ALERTAS DE INVENTARIO
// ========================================================

function verificarStockBajo() {
    const hoy = new Date();
    // Limpiar horas para comparar solo fechas
    hoy.setHours(0,0,0,0);

    const productosBajos = productosAdmin.filter(
        producto => Number(producto.stock) > 0 && Number(producto.stock) <= 5
    );

    const productosAgotados = productosAdmin.filter(
        producto => Number(producto.stock) === 0
    );

    // ➕ NUEVO: Filtro de productos vencidos
    const productosVencidos = productosAdmin.filter(producto => {
        if (!producto.fecha_vencimiento) return false;
        const fechaVenc = new Date(producto.fecha_vencimiento);
        return fechaVenc < hoy && Number(producto.stock) > 0;
    });

    const existente = document.getElementById("alertaStock");
    if (existente) {
        existente.remove();
    }

    if (productosBajos.length === 0 && productosAgotados.length === 0 && productosVencidos.length === 0) {
        return;
    }

    const alerta = document.createElement("div");
    alerta.id = "alertaStock";
    alerta.className = "alerta-stock"; // (Si quieres que sea roja o diferente puedes crear una clase alerta-vencido en tu CSS)

    let mensajesAlerta = [];

    if (productosAgotados.length > 0) {
        mensajesAlerta.push(`${productosAgotados.length} producto(s) agotado(s)`);
    }
    if (productosBajos.length > 0) {
        mensajesAlerta.push(`${productosBajos.length} producto(s) con stock bajo`);
    }
    // ➕ NUEVO aviso de vencidos
    if (productosVencidos.length > 0) {
        alerta.style.backgroundColor = "#ffcccc"; // Fondo rojizo para destacar vencidos
        alerta.style.color = "#990000";
        mensajesAlerta.push(`🚨 ¡Hay ${productosVencidos.length} producto(s) VENCIDO(S)!`);
    }

    alerta.textContent = "⚠️ Atención: " + mensajesAlerta.join(" | ");

    const lista = document.getElementById("lista-productos");
    if (lista) {
        lista.parentNode.insertBefore(alerta, lista);
    }
}

// ========================================================
// UTILS
// ========================================================

function limpiarFormulario() {
    document.getElementById("formulario-producto").reset();
    productoEditando = null;

    const titulo = document.getElementById("titulo-formulario");
    if (titulo) titulo.textContent = "➕ Nuevo producto";

    const btnCancelar = document.getElementById("btn-cancelar");
    if (btnCancelar) btnCancelar.style.display = "none";
}

function mostrarMensaje(mensaje, exito = false) {
    const elemento = document.getElementById("mensaje");
    if (!elemento) return;

    elemento.textContent = mensaje;
    elemento.style.color = exito ? "green" : "red";

    setTimeout(() => {
        elemento.textContent = "";
    }, 4000);
}