document.addEventListener(
    "DOMContentLoaded",
    () => {
        cargarCitas();
        document
            .getElementById(
                "btn-actualizar"
            )
            .addEventListener(
                "click",
                cargarCitas
            );
    }
);

async function cargarCitas() {
    const lista =
        document.getElementById(
            "lista-citas"
        );
    const mensaje =
        document.getElementById(
            "mensaje"
        );
    lista.innerHTML = "";
    mensaje.textContent =
        "🔎 Cargando citas...";
    try {
        const respuesta =
            await fetch(
                "http://localhost:3000/api/citas"
            );
        const resultado =
            await respuesta.json();
        if (!respuesta.ok) {
            throw new Error(
                resultado.mensaje ||
                "No se pudieron cargar las citas."
            );
        }
        const citas =
            resultado.datos;
        if (
            !citas ||
            citas.length === 0
        ) {
            mensaje.textContent =
                "";
            lista.innerHTML = `
                <div class="sin-citas">
                    <h3>
                        📅 No hay citas registradas.
                    </h3>
                </div>
            `;
            return;
        }
        mensaje.textContent =
            `Se encontraron ${citas.length} cita(s).`;
        for (
            const cita
            of citas
        ) {
            await mostrarCita(
                cita,
                lista
            );
        }
    } catch (error) {
        console.error(
            error
        );
        mensaje.textContent =
            "❌ Error cargando las citas.";
    }
}

async function mostrarCita(cita, contenedor) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "cita";
    const nombreCliente = `${cita.nombres || ""} ${cita.apellidos || ""}`.trim();

    // Determinar la clase del estado (incluye ATENDIDA)
    let claseEstado = "estado-pendiente";
    if (cita.estado === "CONFIRMADA") {
        claseEstado = "estado-confirmada";
    } else if (cita.estado === "ATENDIDA") {
        claseEstado = "estado-atendida";
    }

    tarjeta.innerHTML = `
        <h3>
            👤 ${nombreCliente}
        </h3>
        <div class="info">
            <div>
                <strong>DNI:</strong>
                ${cita.dni || "-"}
            </div>
            <div>
                <strong>Fecha:</strong>
                ${formatearFecha(cita.fecha)}
            </div>
            <div>
                <strong>Hora:</strong>
                ${cita.hora_inicio || "-"}
            </div>
            <div>
                <strong>Teléfono:</strong>
                ${cita.telefono || "-"}
            </div>
            <div>
                <strong>Trabajador:</strong>
                ${
                    cita.trabajador_nombres
                    ? `${cita.trabajador_nombres} ${cita.trabajador_apellidos || ""}`
                    : "Sin asignar"
                }
            </div>
            <div>
                <strong>Estado:</strong>
                <span class="estado ${claseEstado}">
                    ${cita.estado}
                </span>
                ${
                    cita.estado === "CONFIRMADA"
                    ? `
                        <button
                            onclick="atenderCita(${cita.id_cita})"
                            style="
                                margin-left: 10px;
                                background-color: #007bff;
                                color: white;
                                border: none;
                                padding: 6px 10px;
                                border-radius: 4px;
                                cursor: pointer;
                            "
                        >
                            🛠️ ATENDER
                        </button>
                    `
                    : ""
                }
            </div>
        </div>
        <div class="servicios">
            <h4>
                💇 Servicios
            </h4>
            <div class="detalle-servicios">
                Cargando...
            </div>
        </div>
    `;

    // 1. IMPORTANTE: Primero se agrega la tarjeta al contenedor
    contenedor.appendChild(tarjeta);

    // 2. Luego se obtienen los servicios sin cortar el flujo del bucle
    const detalle = await obtenerDetalleCita(cita.id_cita);
    const contenedorDetalle = tarjeta.querySelector(".detalle-servicios");
    contenedorDetalle.innerHTML = "";

    if (!detalle || detalle.length === 0) {
        contenedorDetalle.textContent = "No hay servicios registrados.";
    } else {
        detalle.forEach(servicio => {
            const elemento = document.createElement("div");
            elemento.className = "servicio";
            elemento.textContent = `${servicio.nombre} × ${servicio.cantidad} — S/ ${Number(servicio.subtotal).toFixed(2)}`;
            contenedorDetalle.appendChild(elemento);
        });
    }
}

async function obtenerDetalleCita(
    idCita
) {
    try {
        const respuesta =
            await fetch(
                `http://localhost:3000/api/citas/${idCita}/detalle`
            );
        const resultado =
            await respuesta.json();
        if (!respuesta.ok) {
            throw new Error(
                resultado.mensaje
            );
        }
        return resultado.datos || [];
    } catch (error) {
        console.error(
            "Error obteniendo detalle:",
            error
        );
        return [];
    }
}

function formatearFecha(
    fecha
) {
    if (!fecha) {
        return "-";
    }
    return new Date(
        fecha
    ).toLocaleDateString(
        "es-PE"
    );
}

// Nueva función que atiende la cita al hacer clic en el botón
function atenderCita(idCita) {

    window.location.href =
        `atencion.html?id_cita=${idCita}`;

}