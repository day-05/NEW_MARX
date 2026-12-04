const API_URL = "/api/productos";
let productosAdmin = [];
let categoriasTienda = [];
let productoEditando = null, dialogoProducto;

document.addEventListener("DOMContentLoaded", () => {
    prepararInventario();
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
        const precio_proveedor = Number(document.getElementById("precio_proveedor").value) || null; //  NUEVO
        const nombre_proveedor = document.getElementById("nombre_proveedor").value.trim(); //  NUEVO
        const imagen_url = document.getElementById("imagen_url").value.trim();
        const foto = document.getElementById("foto-producto").files[0];
        if (foto && foto.size > 5 * 1024 * 1024) {
            mostrarMensaje("La fotografía debe pesar como máximo 5 MB.");
            return;
        }

        // VALIDACIONES PREVIAS
        if (!nombre) {
            mostrarMensaje(" Ingrese el nombre del producto.");
            return;
        }

        if (isNaN(precio) || precio < 0) {
            mostrarMensaje(" Ingrese un precio válido.");
            return;
        }

        if (isNaN(stock) || stock < 0) {
            mostrarMensaje(" El stock no puede ser un valor negativo.");
            return;
        }

        const datos = {
            nombre,
            descripcion: descripcion || null,
            precio,
            stock,
            fecha_vencimiento: fecha_vencimiento || null,
            precio_proveedor, //  NUEVO
            nombre_proveedor: nombre_proveedor || null, //  NUEVO
            imagen_url: imagen_url || null
        };
        const categoria = document.getElementById("id_categoria");
        if (!categoria.disabled) datos.id_categoria = categoria.value || null;

        const cuerpo = foto ? new FormData() : JSON.stringify(datos);
        if (foto) {
            for (const [clave, valor] of Object.entries(datos)) cuerpo.append(clave, valor ?? "");
            cuerpo.append("foto", foto);
        }
        const guardar = formulario.querySelector('[type="submit"]');
        guardar.disabled = true;
        try {
            mostrarMensaje("⏳ Guardando producto...", true);

            const url = productoEditando ? `${API_URL}/${productoEditando}` : API_URL;
            const metodo = productoEditando ? "PUT" : "POST";

            const respuesta = await Equipo.peticion(url, {
                method: metodo,
                headers: foto ? undefined : { "Content-Type": "application/json" },
                body: cuerpo
            });

            const resultado = await respuesta.json();

            if (!respuesta.ok) {
                mostrarMensaje(resultado.mensaje || " Ocurrió un error al guardar.");
                return;
            }

            const mensajeExito = productoEditando
                ? " Producto actualizado correctamente."
                : " Producto creado correctamente.";

            mostrarMensaje(mensajeExito, true);
            limpiarFormulario();
            dialogoProducto.close();
            cargarProductos();

        } catch (error) {
            console.error("Error al guardar producto:", error);
            mostrarMensaje(" No se pudo conectar con el servidor.");
        } finally {
            guardar.disabled = false;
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
            mensaje.textContent = " La cantidad debe ser mayor a 0.";
            return;
        }

        if (!motivo) {
            mensaje.textContent = " Debes ingresar un motivo.";
            return;
        }

        try {
            const respuesta = await Equipo.peticion(`${API_URL}/${idProducto}/stock`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ cantidad, motivo })
            });

            const datos = await respuesta.json();

            if (!respuesta.ok) {
                mensaje.textContent = datos.mensaje || " No se pudo aumentar el stock.";
                return;
            }

            cerrarModalStock();
            await cargarProductos();
            alert(" Stock actualizado correctamente.");
        } catch (error) {
            console.error("Error al actualizar stock:", error);
            mensaje.textContent = " Error de conexión con el servidor.";
        }
    });
}

// ========================================================
// CARGAR Y MOSTRAR PRODUCTOS
// ========================================================

async function cargarProductos() {
    try {
        const [respuesta, categorias] = await Promise.all([
            Equipo.peticion(API_URL + "/gestion"),
            Equipo.api("tienda/gestion/categorias").catch(() => null)
        ]);
        const resultado = await respuesta.json();

        if (!respuesta.ok || !resultado.ok) {
            document.getElementById("inventario-estado").textContent = resultado.mensaje || "No se pudo cargar el inventario.";
            return;
        }

        productosAdmin = resultado.datos || [];
        aplicarCapacidades(resultado.capacidades);
        const select = document.getElementById("id_categoria");
        select.disabled = !categorias;
        categoriasTienda = categorias?.datos || [];
        select.replaceChildren(new Option("Sin categoría", ""), ...categoriasTienda.map((c) =>
            new Option(c.nombre + (c.activa ? "" : " (oculta)"), c.id_categoria)));
        mostrarProductos(productosAdmin);
        verificarStockBajo();
    } catch (error) {
        console.error("Error cargando productos:", error);
        document.getElementById("inventario-estado").textContent = "Error al cargar los productos.";
    }
}

function mostrarProductos(productos) {
    const filas = document.getElementById("filas-inventario");
    filas.replaceChildren(...productos.map((producto) => {
        const fila = document.createElement("tr");
        const stock = Number(producto.stock);
        const oculto = producto.estado === false;
        const nivel = oculto ? "inactivo" : stock === 0 ? "agotado" : stock <= 5 ? "bajo" : "disponible";
        const foto = fotoCatalogo(producto, "productos");
        const url = foto?.src || "assets/branding/isotipo-taupe.png";
        const nombre = Equipo.escapar(producto.nombre);
        const categoria = categoriasTienda.find((c) => c.id_categoria === producto.id_categoria);
        fila.dataset.filtrable = "true";
        fila.dataset.stock = nivel;
        fila.dataset.busqueda = producto.nombre + " " + (producto.descripcion || "") + " " + (producto.nombre_proveedor || "") + " " + (categoria?.nombre || "");
        fila.innerHTML = `<td><div class="eq-celda-producto"><img src="${Equipo.escapar(url)}" alt="" class="eq-imagen-tabla"><div><strong>${nombre}</strong>
            <small>${Equipo.escapar([categoria?.nombre, producto.nombre_proveedor || producto.descripcion].filter(Boolean).join(" · "))}</small></div></div></td>
            <td>${Equipo.sol(producto.precio)}</td><td>${stock}</td><td>${Equipo.fecha(producto.fecha_vencimiento)}</td>
            <td><span class="eq-estado ${nivel === "disponible" ? "activo" : nivel === "bajo" ? "pendiente" : "inactivo"}">${{agotado:"Agotado",bajo:"Stock bajo",disponible:"Disponible",inactivo:"Oculto"}[nivel]}</span></td>
            <td><div class="eq-accesos">${oculto ? "" : `<button type="button" class="eq-secundario">${Equipo.icono("editar")} Editar</button>
            <button type="button" class="eq-secundario">${Equipo.icono("mas")} Stock</button>`}
            <button type="button" class="eq-secundario">${Equipo.icono("agenda")} Movimientos</button>
            ${oculto ? '<button type="button" class="eq-secundario">Reactivar</button>' :
                `<button type="button" class="eq-secundario" aria-label="Desactivar ${nombre}">${Equipo.icono("eliminar")}</button>`}</div></td>`;
        const acciones = oculto ? [verMovimientos, reactivarProducto] : [editarProducto, aumentarStock, verMovimientos, desactivarProducto];
        fila.querySelectorAll("button").forEach((boton,i) => boton.addEventListener("click",() => acciones[i](producto.id_producto)));
        return fila;
    }));
    document.getElementById("inventario-estado").textContent = productos.length ? "" : "No hay productos registrados.";
}

async function reactivarProducto(idProducto) {
    try {
        await Equipo.api("productos/" + idProducto + "/reactivar", { method: "PATCH" });
        mostrarMensaje("Producto reactivado.", true);
        cargarProductos();
    } catch (error) {
        mostrarMensaje(error.message || "No se pudo reactivar el producto.");
    }
}

function prepararInventario() {
    const lista = document.getElementById("lista-productos");
    lista.innerHTML = '<div class="eq-tabla" id="contenedor-inventario"><table><thead><tr><th>Producto</th><th>Precio</th><th>Stock</th><th>Vencimiento</th><th>Estado</th><th>Acciones</th></tr></thead><tbody id="filas-inventario"></tbody></table></div><p id="inventario-estado" role="status">Cargando inventario…</p>';
    lista.classList.add("eq-inventario");
    dialogoProducto = Equipo.editor("formulario-producto","Producto");
    const barra = Equipo.activarFiltro({
        lista:"#filas-inventario", proveedor:"#contenedor-inventario", etiqueta:"Buscar producto o proveedor",
        configuraciones:[{nombre:"Disponibilidad", atributo:"stock", opciones:[["Disponible","disponible"],["Stock bajo","bajo"],["Agotado","agotado"],["Oculto","inactivo"]]}]
    });
    const nuevo = document.createElement("button");
    nuevo.type = "button";
    nuevo.className = "eq-boton";
    nuevo.innerHTML = Equipo.icono("mas") + " Nuevo producto";
    nuevo.addEventListener("click", () => { limpiarFormulario(); dialogoProducto.showModal(); });
    barra.append(nuevo);
}

function aplicarCapacidades(capacidades) {
    const nota = document.getElementById("nota-campos-producto");
    for (const [campo, disponible] of Object.entries(capacidades || {})) {
        const control = document.getElementById(campo);
        if (!control) continue;
        control.disabled = !disponible;
        control.closest(".campo").hidden = !disponible;
    }
    nota.hidden = !Object.values(capacidades || {}).includes(false);
}

function editarProducto(idProducto) {
    const producto = productosAdmin.find(p => Number(p.id_producto) === Number(idProducto));

    if (!producto) {
        alert(" Producto no encontrado");
        return;
    }

    document.getElementById("foto-producto").value = "";
    document.getElementById("id_categoria").value = producto.id_categoria ?? "";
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
    if (titulo) titulo.textContent = " Editar producto";

    const btnCancelar = document.getElementById("btn-cancelar");
    if (btnCancelar) btnCancelar.style.display = "inline-block";

    dialogoProducto.showModal();
}

async function desactivarProducto(idProducto) {
    const producto = productosAdmin.find(p => Number(p.id_producto) === Number(idProducto));
    const nombreProducto = producto ? producto.nombre : "este producto";

    const confirmar = confirm(` ¿Deseas desactivar "${nombreProducto}"?`);
    if (!confirmar) return;

    try {
        const respuesta = await Equipo.peticion(`${API_URL}/${idProducto}`, {
            method: "DELETE"
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            alert(resultado.mensaje || " No se pudo desactivar el producto");
            return;
        }

        alert(" Producto desactivado correctamente");
        cargarProductos();
    } catch (error) {
        console.error("Error al desactivar producto:", error);
        alert(" No se pudo conectar con el servidor");
    }
}

// ========================================================
// MODAL: AUMENTAR STOCK
// ========================================================

function aumentarStock(id) {
    const producto = productosAdmin.find(p => Number(p.id_producto) === Number(id));

    if (!producto) {
        alert(" Producto no encontrado.");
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
        const respuesta = await Equipo.peticion(`${API_URL}/${id}/movimientos`);
        const resultado = await respuesta.json();

        if (!respuesta.ok || !resultado.ok) {
            mensaje.textContent = resultado.mensaje || " No se pudieron obtener los movimientos.";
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
                <td>${Equipo.escapar(movimiento.motivo || "-")}</td>
            `;

            tbody.appendChild(fila);
        });

    } catch (error) {
        console.error("Error al obtener movimientos:", error);
        mensaje.textContent = " Error de conexión con el servidor.";
    }
}

function cerrarModalMovimientos() {
    document.getElementById("modalMovimientos").classList.remove("activo");
}

// ========================================================
// ALERTAS DE INVENTARIO
// ========================================================

function verificarStockBajo() {
    const hoy = Equipo.hoy();
    const vigentes = productosAdmin.filter((producto) => producto.estado !== false);
    // Limpiar horas para comparar solo fechas


    const productosBajos = vigentes.filter(
        producto => Number(producto.stock) > 0 && Number(producto.stock) <= 5
    );

    const productosAgotados = vigentes.filter(
        producto => Number(producto.stock) === 0
    );

    //  NUEVO: Filtro de productos vencidos
    const productosVencidos = vigentes.filter(producto => {
        if (!producto.fecha_vencimiento) return false;
        const fechaVenc = Equipo.dia(producto.fecha_vencimiento);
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
    //  NUEVO aviso de vencidos
    if (productosVencidos.length > 0) {
        alerta.style.backgroundColor = "#ffcccc"; // Fondo rojizo para destacar vencidos
        alerta.style.color = "#990000";
        mensajesAlerta.push(` ¡Hay ${productosVencidos.length} producto(s) VENCIDO(S)!`);
    }

    alerta.textContent = " Atención: " + mensajesAlerta.join(" | ");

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
    if (titulo) titulo.textContent = " Nuevo producto";

    const btnCancelar = document.getElementById("btn-cancelar");
    if (btnCancelar) btnCancelar.style.display = "none";
}

function mostrarMensaje(mensaje, exito = false) {
    const elemento = document.getElementById("mensaje");
    if (!elemento) return;

    elemento.textContent = Equipo.limpiar(mensaje);
    if (!dialogoProducto.open || exito) document.getElementById("productos-aviso").textContent = elemento.textContent;
    elemento.style.color = exito ? "green" : "red";

    setTimeout(() => {
        elemento.textContent = "";
    }, 4000);
}
