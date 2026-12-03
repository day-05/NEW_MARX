const API_URL = "http://localhost:3000/api";
const token = localStorage.getItem("token");
const usuario = JSON.parse(localStorage.getItem("usuario") || "null");
const tablaBoletas = document.getElementById("tabla-boletas");
const mensaje = document.getElementById("mensaje");
const modal = document.getElementById("modal-boleta");
const detalleBoleta = document.getElementById("detalle-boleta");
const buscarInput = document.getElementById("buscar-boleta");
const btnBuscar = document.getElementById("btn-buscar");
const btnMostrarTodas = document.getElementById("btn-mostrar-todas");
const cerrarModal = document.getElementById("cerrar-modal");
const btnCerrarSesion = document.getElementById("btn-cerrar-sesion");
const btnPanelTrabajador = document.getElementById("btn-panel-trabajador");
const btnPanelAdmin = document.getElementById("btn-panel-admin");

/* VERIFICAR SESIÓN */
if (!token || !usuario) {
    window.location.href = "login.html";
}

/* MOSTRAR NAVEGACIÓN SEGÚN ROL */
if (usuario && usuario.id_rol === 1) {
    btnPanelTrabajador.style.display = "none";
    document.getElementById("pagos-boletas-tabs").hidden = false;
} else if (usuario && usuario.id_rol === 2) {
    btnPanelAdmin.style.display = "none";
} else {
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");
    window.location.href = "login.html";
}

/* HEADERS*/
function obtenerHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
    };
}

/* MENSAJE*/
function mostrarMensaje(texto) {
    mensaje.textContent = texto;
    mensaje.style.display = "block";
}

function ocultarMensaje() {
    mensaje.style.display = "none";
}

/* CARGAR BOLETAS */
async function cargarBoletas() {
    try {
        ocultarMensaje();
        tablaBoletas.innerHTML = `
            <tr>
                <td colspan="9">
                    Cargando boletas...
                </td>
            </tr>
        `;
        const respuesta = await Equipo.peticion(`${API_URL}/boletas`, {
            method: "GET",
            headers: obtenerHeaders()
        });
        const resultado = await respuesta.json();
        if (!respuesta.ok) {
            throw new Error(
                resultado.mensaje || "No se pudieron cargar las boletas"
            );
        }
        mostrarBoletas(resultado.datos || []);
        buscarBoletas();
    } catch (error) {
        console.error(error);
        tablaBoletas.innerHTML = `
            <tr>
                <td colspan="9">
                    Error al cargar las boletas.
                </td>
            </tr>
        `;
        mostrarMensaje(error.message);
    }
}

/* MOSTRAR BOLETAS EN TABLA (CORREGIDO) */
function mostrarBoletas(boletas) {
    if (!boletas.length) {
        tablaBoletas.innerHTML = `
            <tr>
                <td colspan="9">
                    No existen boletas registradas.
                </td>
            </tr>
        `;
        return;
    }
    tablaBoletas.innerHTML = "";
    boletas.forEach(boleta => {
        const fila = document.createElement("tr");
        fila.dataset.fecha = Equipo.dia(boleta.fecha_emision);
        const subtotal = Number(boleta.subtotal || 0);
        
        // Uso de adelanto_inicial con fallback a adelanto por compatibilidad
        const adelantoInicial = Number(
            boleta.adelanto_inicial !== undefined ? boleta.adelanto_inicial : (boleta.adelanto || 0)
        );
        const total = Number(boleta.total || 0);

        fila.innerHTML = `
            <td>
                ${Equipo.escapar(boleta.numero_boleta)}
            </td>
            <td>
                ${Equipo.escapar(boleta.nombres)} ${Equipo.escapar(boleta.apellidos)}
            </td>
            <td>
                ${Equipo.escapar(boleta.dni)}
            </td>
            <td>
                ${boleta.id_cita}
            </td>
            <td>
                S/ ${subtotal.toFixed(2)}
            </td>
            <td>
                S/ ${adelantoInicial.toFixed(2)}
            </td>
            <td>
                S/ ${total.toFixed(2)}
            </td>
            <td>
                ${Equipo.estado(boleta.estado)}
            </td>
            <td>
                <button
                    class="eq-secundario"
                    onclick="verBoleta(${boleta.id_boleta})"
                >
                     Ver
                </button>
            </td>
        `;
        tablaBoletas.appendChild(fila);
    });
}

/* VER BOLETA */
async function verBoleta(idBoleta) {
    try {
        const detalleBoleta = document.getElementById("detalle-boleta");
        const modal = document.getElementById("modal-boleta");
        if (detalleBoleta) detalleBoleta.innerHTML = "Cargando...";
        if (modal) modal.style.display = "flex";
        const respuesta = await Equipo.peticion(
            `${API_URL}/boletas/${idBoleta}`,
            {
                method: "GET",
                headers: obtenerHeaders()
            }
        );
        const resultado = await respuesta.json();
        if (!respuesta.ok) {
            throw new Error(
                resultado.mensaje || "No se pudo obtener la boleta"
            );
        }
        const datos = resultado.datos || resultado;
        const boleta = datos.boleta || datos;
        const detalle = datos.servicios || datos.productos || datos.detalle || datos.detalles || datos.boleta_detalle || [];
        mostrarDetalleBoleta(boleta, detalle);
    } catch (error) {
        console.error("Error al ver boleta:", error);
        const detalleBoleta = document.getElementById("detalle-boleta");
        if (detalleBoleta) {
            detalleBoleta.innerHTML = `
                <p>
                     ${error.message}
                </p>
            `;
        }
    }
}

/* MOSTRAR DETALLE CON ID OCULTO (CORREGIDO) */
function mostrarDetalleBoleta(boleta, detalle) {
    const detalleBoleta = document.getElementById("detalle-boleta");
    if (!detalleBoleta || !boleta) return;
    
    const subtotal = Number(boleta.subtotal || 0);
    
    // Obtener los datos desglosados del backend
    const adelantoInicial = Number(
        boleta.adelanto_inicial !== undefined ? boleta.adelanto_inicial : (boleta.adelanto || 0)
    );
    const totalAbonado = Number(
        boleta.total_abonado !== undefined ? boleta.total_abonado : (boleta.adelanto || 0)
    );
    const total = Number(boleta.total || 0);

    // Calcular el pago del saldo y el saldo pendiente real
    const pagoSaldoPendiente = totalAbonado > adelantoInicial ? (totalAbonado - adelantoInicial) : 0;
    const saldo = Math.max(total - totalAbonado, 0);
    
    let filas = "";
    if (detalle && detalle.length) {
        detalle.forEach(item => {
            filas += `
                <tr>
                    <td>${item.tipo_item || "ITEM"}</td>
                    <td>${item.descripcion || item.nombre || "-"}</td>
                    <td>${item.cantidad || 0}</td>
                    <td>S/ ${Number(item.precio_unitario || 0).toFixed(2)}</td>
                    <td>S/ ${Number(item.subtotal || 0).toFixed(2)}</td>
                </tr>
            `;
        });
    } else {
        filas = `
            <tr>
                <td colspan="5">No hay detalles registrados.</td>
            </tr>
        `;
    }

    // Botón dinámico para Cancelar Deuda si el saldo pendiente es mayor a 0
    let botonCancelarDeuda = "";
    if (saldo > 0 && boleta.id_cita) {
        botonCancelarDeuda = `
            <button 
                onclick="procesarCancelarDeuda(${boleta.id_cita}, ${saldo}, ${boleta.id_boleta})" 
                style="padding: 10px 20px; background-color: #17a2b8; color: white; border: none; border-radius: 5px; cursor: pointer; font-weight: bold; margin-right: 10px;"
            >
                 Cancelar Deuda
            </button>
        `;
    }

    // HTML dinámico del pago de saldo
    let htmlPagoSaldo = "";
    if (pagoSaldoPendiente > 0) {
        htmlPagoSaldo = `
            <div class="resumen-linea">
                <span>Pago saldo pendiente:</span>
                <strong>S/ ${pagoSaldoPendiente.toFixed(2)}</strong>
            </div>
        `;
    }

    detalleBoleta.innerHTML = `
        <!-- Campo oculto para permitir que procesarCancelarDeuda re-renderice este modal -->
        <input type="hidden" id="id-boleta-hidden" value="${boleta.id_boleta}" />
        
        <div class="detalle-cabecera">
            <h3>Boleta ${boleta.numero_boleta || "-"}</h3>
            <p><strong>Cliente:</strong> ${Equipo.escapar(boleta.nombres)} ${Equipo.escapar(boleta.apellidos)}</p>
            <p><strong>DNI:</strong> ${boleta.dni || "-"}</p>
            <p><strong>Cita:</strong> #${boleta.id_cita || "-"}</p>
            <p><strong>Fecha emisión:</strong> ${typeof formatearFecha === "function" ? formatearFecha(boleta.fecha_emision) : (boleta.fecha_emision || "-")}</p>
            <p><strong>Estado:</strong> ${boleta.estado || "-"}</p>
        </div>
        <h3>Detalle</h3>
        <table class="detalle-tabla">
            <thead>
                <tr>
                    <th>Tipo</th>
                    <th>Descripción</th>
                    <th>Cantidad</th>
                    <th>Precio</th>
                    <th>Subtotal</th>
                </tr>
            </thead>
            <tbody>
                ${filas}
            </tbody>
        </table>
        <div class="resumen-boleta">
            <div class="resumen-linea">
                <span>Subtotal:</span>
                <strong>S/ ${subtotal.toFixed(2)}</strong>
            </div>
            <div class="resumen-linea">
                <span>Adelanto inicial:</span>
                <strong>S/ ${adelantoInicial.toFixed(2)}</strong>
            </div>
            ${htmlPagoSaldo}
            <div class="resumen-linea resumen-total">
                <span>Total:</span>
                <strong>S/ ${total.toFixed(2)}</strong>
            </div>
            <div class="saldo">
                Saldo pendiente: S/ ${saldo.toFixed(2)}
            </div>
        </div>
        <div style="margin-top: 20px; text-align: right;" class="no-imprimir">
            ${botonCancelarDeuda}
            <button onclick="imprimirBoleta()" style="padding: 10px 20px; background-color: #28a745; color: white; border: none; border-radius: 5px; cursor: pointer; font-weight: bold;">
                 Imprimir Boleta
            </button>
        </div>
    `;
}

/* FORMATEAR FECHA */
function formatearFecha(fecha) {
    if (!fecha) {
        return "-";
    }
    const fechaObj = new Date(fecha);
    if (isNaN(fechaObj.getTime())) {
        return fecha;
    }
    return Equipo.fecha(fecha);
}

/* BUSCAR */
function buscarBoletas() {
    const texto = buscarInput.value.trim().toLowerCase();
    const desde = document.getElementById("boletas-desde").value;
    const hasta = document.getElementById("boletas-hasta").value;
    for (const fila of tablaBoletas.querySelectorAll("tr[data-fecha]")) {
        fila.hidden = !fila.textContent.toLowerCase().includes(texto) ||
            (desde && fila.dataset.fecha < desde) || (hasta && fila.dataset.fecha > hasta);
    }
}

/* CERRAR MODAL */
function cerrarModalBoleta() {
    modal.style.display = "none";
}

cerrarModal.addEventListener(
    "click",
    cerrarModalBoleta
);

modal.addEventListener(
    "click",
    function(event) {
        if (event.target === modal) {
            cerrarModalBoleta();
        }
    }
);

/* CERRAR SESIÓN */
btnCerrarSesion.addEventListener(
    "click",
    function() {
        localStorage.removeItem("token");
        localStorage.removeItem("usuario");
        window.location.href = "index.html";
    }
);

/* BOTONES */
btnBuscar.addEventListener(
    "click",
    buscarBoletas
);

btnMostrarTodas.addEventListener(
    "click",
    () => {
        buscarInput.value = "";
        document.getElementById("boletas-desde").value = "";
        document.getElementById("boletas-hasta").value = "";
        cargarBoletas();
    }
);

buscarInput.addEventListener(
    "keyup",
    function(event) {
        if (event.key === "Enter") {
            buscarBoletas();
        }
    }
);

/* IMPRIMIR BOLETA */
function imprimirBoleta() {
    window.print();
}

/* PROCESAR CANCELAR DEUDA REVISADO */
async function procesarCancelarDeuda(idCita, saldoPendiente, idBoleta) {
    if (!confirm(`¿Está seguro de cancelar el saldo pendiente de S/ ${saldoPendiente.toFixed(2)}?`)) {
        return;
    }

    try {
        const respuesta = await Equipo.peticion(`${API_URL}/pagos/cancelar-deuda`, {
            method: "POST",
            headers: obtenerHeaders(),
            body: JSON.stringify({
                id_cita: idCita,
                monto: saldoPendiente,
                metodo_pago: "EFECTIVO"
            })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok || !resultado.ok) {
            throw new Error(resultado.mensaje || "Error al registrar la cancelación de la deuda.");
        }

        alert("¡Deuda cancelada correctamente!");
        
        // 1. Refrescar la tabla principal de boletas
        cargarBoletas();

        // 2. Refrescar el modal usando la ID recibida por parámetro o la del input oculto
        const idBoletaActual = idBoleta || document.getElementById("id-boleta-hidden")?.value;
        if (idBoletaActual) {
            verBoleta(idBoletaActual);
        }
    } catch (error) {
        console.error("Error al cancelar deuda:", error);
        alert(error.message);
    }
}

cargarBoletas();