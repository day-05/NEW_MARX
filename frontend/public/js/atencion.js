const API = "/api";
const token = localStorage.getItem("token");
const usuario = JSON.parse(localStorage.getItem("usuario") || "null");
// VERIFICAR SESIÓN
if (!token || !usuario) {
    window.location.href = "login.html";
}
// OBTENER ID DE LA CITA
const parametros = new URLSearchParams(window.location.search);
const idCita = Number(parametros.get("id_cita"));
if (!Number.isInteger(idCita) || idCita <= 0) {
    alert("No se encontró una cita válida.");
    window.location.href = "trabajador.html";
}
// ELEMENTOS
const infoCita = document.getElementById("infoCita");
const listaServicios = document.getElementById("listaServicios");
const listaProductos = document.getElementById("listaProductos");
const totalServicios = document.getElementById("totalServicios");
const totalProductos = document.getElementById("totalProductos");
const totalGeneral = document.getElementById("totalGeneral");
// MODAL SERVICIO
const modalServicio = document.getElementById("modalServicio");
const selectServicio = document.getElementById("selectServicio");
const cantidadServicio = document.getElementById("cantidadServicio");
// MODAL PRODUCTO
const modalProducto = document.getElementById("modalProducto");
const selectProducto = document.getElementById("selectProducto");
const cantidadProducto = document.getElementById("cantidadProducto");
// HEADERS
function obtenerHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
    };
}
// CARGAR DATOS INICIALES
async function cargarTodo() {
    try {
        await cargarCita();
        await cargarServicios();
        await cargarProductos();
    } catch (error) {
        console.error(error);
        alert("Ocurrió un error al cargar la atención.");
    }
}
// CARGAR INFORMACIÓN DE LA CITA
async function cargarCita() {
    const respuesta = await Equipo.peticion(
        `${API}/citas/${idCita}/detalle`,
        {
            headers: obtenerHeaders()
        }
    );
    const resultado = await respuesta.json();
    if (!respuesta.ok) {
        throw new Error(
            resultado.mensaje || "No se pudo cargar la cita."
        );
    }
    /*
        El endpoint devuelve el detalle de la cita.
        Buscamos también la información general.
    */
    const respuestaCitas = await Equipo.peticion(
        `${API}/citas`,
        {
            headers: obtenerHeaders()
        }
    );
    const resultadoCitas = await respuestaCitas.json();
    if (!respuestaCitas.ok) {
        throw new Error(
            resultadoCitas.mensaje ||
            "No se pudieron cargar las citas."
        );
    }
    const cita = resultadoCitas.datos.find(
        item => Number(item.id_cita) === idCita
    );
    if (!cita) {
        throw new Error("No se encontró la cita.");
    }
    mostrarInformacionCita(cita);
    mostrarServicios(resultado.datos);
}
// MOSTRAR INFORMACIÓN DE CITA
function mostrarInformacionCita(cita) {
    infoCita.innerHTML = `
        <div class="info-item">
            <strong>Cliente</strong>
            <span>
                ${Equipo.escapar(cita.nombres)} ${Equipo.escapar(cita.apellidos)}
            </span>
        </div>
        <div class="info-item">
            <strong>DNI</strong>
            <span>
                ${Equipo.escapar(cita.dni) || "—"}
            </span>
        </div>
        <div class="info-item">
            <strong>Fecha</strong>
            <span>
                ${Equipo.fecha(cita.fecha)}
            </span>
        </div>
        <div class="info-item">
            <strong>Hora</strong>
            <span>
                ${Equipo.hora(cita.hora_inicio) || "—"}
            </span>
        </div>
        <div class="info-item">
            <strong>Estado</strong>
            <span>
                ${Equipo.estado(cita.estado)}
            </span>
        </div>
        <div class="info-item"><strong>Teléfono</strong><span>${Equipo.escapar(cita.telefono) || "—"}</span></div>
        <div class="info-item"><strong>Observaciones</strong><span>${Equipo.escapar(cita.observaciones || "Sin observaciones")}</span></div>
    `;
}
// SERVICIOS DE LA CITA
function mostrarServicios(servicios) {
    if (!servicios || servicios.length === 0) {
        listaServicios.innerHTML =
            "<p>No hay servicios registrados.</p>";
        totalServicios.textContent = "S/ 0.00";
        calcularTotal();
        return;
    }
    let total = 0;
    let html = `
        <table class="tabla">
            <thead>
                <tr>
                    <th>Servicio</th>
                    <th>Cantidad</th>
                    <th>Precio</th>
                    <th>Subtotal</th>
                </tr>
            </thead>
            <tbody>
    `;
    servicios.forEach(servicio => {
        const cantidad = Number(servicio.cantidad);
        const precio = Number(servicio.precio_unitario);
        const subtotal = Number(servicio.subtotal);
        total += subtotal;
        html += `
            <tr>
                <td>
                    ${servicio.nombre}
                </td>
                <td>
                    ${cantidad}
                </td>
                <td>
                    S/ ${precio.toFixed(2)}
                </td>
                <td>
                    S/ ${subtotal.toFixed(2)}
                </td>
            </tr>
        `;
    });
    html += `
            </tbody>
        </table>
    `;
    listaServicios.innerHTML = html;
    totalServicios.textContent =
        `S/ ${total.toFixed(2)}`;
    calcularTotal();
}
// CARGAR PRODUCTOS
async function cargarProductos() {
    const respuesta = await Equipo.peticion(
        `${API}/productos/atencion`,
        {
            headers: obtenerHeaders()
        }
    );
    const resultado = await respuesta.json();
    if (!respuesta.ok) {
        throw new Error(
            resultado.mensaje ||
            "No se pudieron cargar los productos."
        );
    }
    llenarSelectProductos(resultado.datos);
    await cargarProductosConsumidos();
}
// CARGAR PRODUCTOS CONSUMIDOS
async function cargarProductosConsumidos() {
    try {
        const respuesta = await Equipo.peticion(
            `${API}/productos/consumo/cita/${idCita}`,
            {
                headers: obtenerHeaders()
            }
        );
        const resultado = await respuesta.json();
        if (!respuesta.ok) {
            throw new Error(
                resultado.mensaje ||
                "No se pudieron cargar los productos consumidos."
            );
        }
        const productos = resultado.datos || [];
        if (productos.length === 0) {
            listaProductos.innerHTML = `
                <p>
                    No hay productos consumidos
                    en esta atención.
                </p>
            `;
            totalProductos.textContent = "S/ 0.00";
            calcularTotal();
            return;
        }
        let total = 0;
        let html = `
            <table class="tabla">
                <thead>
                    <tr>
                        <th>Producto</th>
                        <th>Cantidad</th>
                        <th>Precio</th>
                        <th>Subtotal</th>
                    </tr>
                </thead>
                <tbody>
        `;
        productos.forEach(producto => {
            const cantidad = Number(producto.cantidad);
            const precio = Number(producto.precio_unitario);
            const subtotal = Number(producto.subtotal);
            total += subtotal;
            html += `
                <tr>
                    <td>
                        ${producto.producto}
                    </td>
                    <td>
                        ${cantidad}
                    </td>
                    <td>
                        S/ ${precio.toFixed(2)}
                    </td>
                    <td>
                        S/ ${subtotal.toFixed(2)}
                    </td>
                </tr>
            `;
        });
        html += `
                </tbody>
            </table>
        `;
        listaProductos.innerHTML = html;
        totalProductos.textContent =
            `S/ ${total.toFixed(2)}`;
        calcularTotal();
    } catch (error) {
        console.error(
            "Error al cargar productos consumidos:",
            error
        );
        listaProductos.innerHTML = `
            <p>
                No se pudieron cargar
                los productos consumidos.
            </p>
        `;
        totalProductos.textContent = "S/ 0.00";
        calcularTotal();
    }
}
// LLENAR SELECT DE PRODUCTOS
function llenarSelectProductos(productos) {
    selectProducto.innerHTML = `
        <option value="">
            Seleccione un producto
        </option>
    `;
    productos.forEach(producto => {
        const stock = Number(producto.stock);
        const option = document.createElement("option");
        option.value = producto.id_producto;
        option.textContent =
            `${producto.nombre} - S/ ${Number(producto.precio).toFixed(2)} - Stock: ${stock}`;
        if (stock <= 0) {
            option.disabled = true;
        }
        selectProducto.appendChild(option);
    });
}
// CARGAR SERVICIOS DISPONIBLES
async function cargarServicios() {
    const respuesta = await Equipo.peticion(
        `${API}/servicios`
    );
    const resultado = await respuesta.json();
    if (!respuesta.ok) {
        throw new Error(
            resultado.mensaje ||
            "No se pudieron cargar los servicios."
        );
    }
    selectServicio.innerHTML = `
        <option value="">
            Seleccione un servicio
        </option>
    `;
    resultado.datos.filter((servicio) => servicio.precio != null).forEach(servicio => {
        const option = document.createElement("option");
        option.value = servicio.id_servicio;
        option.textContent =
            `${servicio.nombre} - S/ ${Number(servicio.precio).toFixed(2)}`;
        selectServicio.appendChild(option);
    });
}
// ABRIR MODAL SERVICIO
document
    .getElementById("btnAgregarServicio")
    .addEventListener("click", () => {
        modalServicio.style.display = "flex";
    });
// CERRAR MODAL SERVICIO
document
    .getElementById("cerrarModalServicio")
    .addEventListener("click", () => {
        modalServicio.style.display = "none";
    });
// ABRIR MODAL PRODUCTO
document
    .getElementById("btnAgregarProducto")
    .addEventListener("click", () => {
        modalProducto.style.display = "flex";
    });
// CERRAR MODAL PRODUCTO
document
    .getElementById("cerrarModalProducto")
    .addEventListener("click", () => {
        modalProducto.style.display = "none";
    });
// AGREGAR SERVICIO
document
    .getElementById("btnGuardarServicio")
    .addEventListener("click", async () => {
        const idServicio =
            Number(selectServicio.value);
        const cantidad =
            Number(cantidadServicio.value);
        if (!Number.isInteger(idServicio) || idServicio <= 0) {
            alert("Seleccione un servicio.");
            return;
        }
        if (!Number.isInteger(cantidad) || cantidad <= 0) {
            alert("Ingrese una cantidad válida.");
            return;
        }
        try {
            const respuesta = await Equipo.peticion(
                `${API}/citas/${idCita}/servicios`,
                {
                    method: "POST",
                    headers: obtenerHeaders(),
                    body: JSON.stringify({
                        id_servicio: idServicio,
                        cantidad: cantidad
                    })
                }
            );
            const resultado = await respuesta.json();
            if (!respuesta.ok) {
                alert(
                    resultado.mensaje ||
                    "No se pudo agregar el servicio."
                );
                return;
            }
            alert("Servicio agregado correctamente.");
            modalServicio.style.display = "none";
            selectServicio.value = "";
            cantidadServicio.value = 1;
            await cargarCita();
        } catch (error) {
            console.error(error);
            alert(
                "Error al agregar el servicio."
            );
        }
    });
// REGISTRAR PRODUCTO CONSUMIDO
document
    .getElementById("btnGuardarProducto")
    .addEventListener("click", async () => {
        const idProducto =
            Number(selectProducto.value);
        const cantidad =
            Number(cantidadProducto.value);
        if (!Number.isInteger(idProducto) || idProducto <= 0) {
            alert("Seleccione un producto.");
            return;
        }
        if (!Number.isInteger(cantidad) || cantidad <= 0) {
            alert("Ingrese una cantidad válida.");
            return;
        }
        try {
            const respuesta = await Equipo.peticion(
                `${API}/productos/consumo`,
                {
                    method: "POST",
                    headers: obtenerHeaders(),
                    body: JSON.stringify({
                        id_cita: idCita,
                        id_producto: idProducto,
                        cantidad: cantidad
                    })
                }
            );
            const resultado = await respuesta.json();
            if (!respuesta.ok) {
                if (
                    resultado.mensaje ===
                    "Stock insuficiente"
                ) {
                    alert(
                        `Stock insuficiente.\n\nDisponible: ${resultado.stock_disponible}`
                    );
                } else {
                    alert(
                        resultado.mensaje ||
                        "No se pudo registrar el consumo."
                    );
                }
                return;
            }
            alert(
                `Producto registrado correctamente.\n\n` +
                `${resultado.datos.producto}\n` +
                `Cantidad: ${resultado.datos.cantidad}\n` +
                `Subtotal: S/ ${Number(
                    resultado.datos.subtotal
                ).toFixed(2)}`
            );
            modalProducto.style.display = "none";
            selectProducto.value = "";
            cantidadProducto.value = 1;
            await cargarProductos();
        } catch (error) {
            console.error(error);
            alert(
                "Error al registrar el producto."
            );
        }
    });
// CALCULAR TOTAL
function calcularTotal() {
    const servicios =
        convertirNumero(totalServicios.textContent);
    const productos =
        convertirNumero(totalProductos.textContent);
    const total =
        servicios + productos;
    totalGeneral.textContent =
        `S/ ${total.toFixed(2)}`;
}
// CONVERTIR MONTO
function convertirNumero(texto) {
    return Number(
        texto
            .replace("S/", "")
            .trim()
    ) || 0;
}
// FORMATEAR FECHA
function formatearFecha(fecha) {
    if (!fecha) {
        return "-";
    }
    const fechaObj =
        new Date(fecha);
    if (isNaN(fechaObj.getTime())) {
        return fecha;
    }
    return fechaObj.toLocaleDateString(
        "es-PE"
    );
}
// FINALIZAR ATENCIÓN Y GENERAR BOLETA
document
    .getElementById("btnFinalizar")
    .addEventListener("click", async () => {
        const confirmar = confirm(
            "¿Está seguro de finalizar esta atención?\n\n" +
            "La cita quedará como ATENDIDA y se generará la boleta."
        );
        if (!confirmar) {
            return;
        }
        try {
            // ==========================================
            // PASO 1: FINALIZAR ATENCIÓN
            // ==========================================
            const respuestaEstado = await Equipo.peticion(
                `${API}/citas/${idCita}/estado`,
                {
                    method: "PATCH",
                    headers: obtenerHeaders(),
                    body: JSON.stringify({
                        estado: "ATENDIDA"
                    })
                }
            );
            const resultadoEstado =
                await respuestaEstado.json();
            if (!respuestaEstado.ok) {
                alert(
                    resultadoEstado.mensaje ||
                    "No se pudo finalizar la atención."
                );
                return;
            }
            // ==========================================
            // PASO 2: GENERAR BOLETA
            // ==========================================
            const respuestaBoleta = await Equipo.peticion(
                `${API}/boletas`,
                {
                    method: "POST",
                    headers: obtenerHeaders(),
                    body: JSON.stringify({
                        id_cita: idCita
                    })
                }
            );
            const resultadoBoleta =
                await respuestaBoleta.json();
            if (!respuestaBoleta.ok) {
                alert(
                    resultadoBoleta.mensaje ||
                    "La atención fue finalizada, pero no se pudo generar la boleta."
                );
                return;
            }
            // ==========================================
            // PASO 3: ÉXITO
            // ==========================================
            alert(
                "¡Atención finalizada y boleta generada correctamente!"
            );
            window.location.href =
                "boletas.html";
        } catch (error) {
            console.error(
                "Error al finalizar atención y generar boleta:",
                error
            );
            alert(
                "Ocurrió un error al finalizar la atención."
            );
        }
    });
// CERRAR SESIÓN
document
    .getElementById("btnCerrarSesion")
    .addEventListener("click", () => {
        localStorage.removeItem("token");
        localStorage.removeItem("usuario");
        window.location.href = "index.html";
    });
// INICIAR
cargarTodo();
