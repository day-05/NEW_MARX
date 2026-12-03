// ========================================
// VERIFICAR SESIÓN DEL ADMINISTRADOR
// ========================================

const token = localStorage.getItem("token");
const usuarioGuardado = localStorage.getItem("usuario");


// Si no hay sesión,
// regresar al login.

if (!token || !usuarioGuardado) {

    window.location.href = "login.html";

}


// Convertimos el usuario guardado
// desde localStorage.

const usuario = JSON.parse(usuarioGuardado);


// ========================================
// VERIFICAR ROL
// ========================================

// Rol 1 = Administrador

if (usuario.id_rol !== 1) {

    alert(
        "❌ No tienes permisos para acceder al panel administrativo."
    );

    localStorage.removeItem("token");
    localStorage.removeItem("usuario");

    window.location.href = "login.html";

}


// ========================================
// CUANDO CARGA LA PÁGINA
// ========================================

document.addEventListener(
    "DOMContentLoaded",
    () => {

        // Mostrar usuario
        mostrarUsuario();

        // Cargar pagos pendientes
        cargarPagosPendientes();

        // Botón actualizar
        const btnActualizar =
            document.getElementById(
                "btn-actualizar"
            );

        if (btnActualizar) {

            btnActualizar.addEventListener(
                "click",
                cargarPagosPendientes
            );

        }


        // Botón cerrar sesión
        const btnCerrarSesion =
            document.getElementById(
                "btn-cerrar-sesion"
            );

        if (btnCerrarSesion) {

            btnCerrarSesion.addEventListener(
                "click",
                cerrarSesion
            );

        }

    }
);


// ========================================
// MOSTRAR USUARIO
// ========================================

function mostrarUsuario() {

    const elemento =
        document.getElementById(
            "nombre-usuario"
        );

    if (!elemento) {
        return;
    }

    elemento.textContent =
        usuario.email || "Administrador";

}


// ========================================
// CERRAR SESIÓN
// ========================================

function cerrarSesion() {

    const confirmar =
        confirm(
            "¿Deseas cerrar sesión?"
        );

    if (!confirmar) {
        return;
    }

    localStorage.removeItem(
        "token"
    );

    localStorage.removeItem(
        "usuario"
    );

    window.location.href =
        "login.html";

}


// ========================================
// PAGOS PENDIENTES
// ========================================

async function cargarPagosPendientes() {

    const lista =
        document.getElementById(
            "lista-pagos"
        );

    const mensaje =
        document.getElementById(
            "mensaje"
        );


    if (!lista || !mensaje) {
        return;
    }


    lista.innerHTML = "";

    mensaje.textContent =
        "🔎 Cargando pagos pendientes...";


    try {

        const respuesta =
            await fetch(
                "http://localhost:3000/api/pagos/pendientes"
            );


        const resultado =
            await respuesta.json();


        if (!respuesta.ok) {

            throw new Error(
                resultado.mensaje ||
                "Error obteniendo pagos."
            );

        }


        const pagos =
            resultado.datos;


        if (
            !pagos ||
            pagos.length === 0
        ) {

            mensaje.textContent = "";

            lista.innerHTML = `

                <div class="sin-pagos">

                    <h3>
                        ✅ No hay pagos pendientes
                    </h3>

                    <p>
                        Todos los pagos han sido procesados.
                    </p>

                </div>

            `;

            return;

        }


        mensaje.textContent =
            `Hay ${pagos.length} pago(s) pendiente(s).`;


        pagos.forEach(
            pago => {

                mostrarPago(
                    pago,
                    lista
                );

            }
        );


    } catch (error) {

        console.error(
            "Error:",
            error
        );

        mensaje.textContent =
            "❌ No se pudieron cargar los pagos.";

    }

}


// ========================================
// MOSTRAR PAGO
// ========================================

function mostrarPago(
    pago,
    contenedor
) {

    const tarjeta =
        document.createElement(
            "article"
        );


    tarjeta.className =
        "pago-card";


    const nombreCliente =
        `${pago.nombres || ""} ${pago.apellidos || ""}`.trim();


    const voucherUrl =
        `http://localhost:3000${pago.voucher_url}`;


    tarjeta.innerHTML = `

        <h3>
            👤 ${nombreCliente}
        </h3>


        <div class="datos-pago">

            <div>
                <strong>DNI:</strong>
                ${pago.dni || "-"}
            </div>

            <div>
                <strong>Cita:</strong>
                #${pago.id_cita}
            </div>

            <div>
                <strong>Método:</strong>
                ${pago.metodo_pago}
            </div>

            <div>
                <strong>Adelanto:</strong>
                S/ ${Number(pago.monto).toFixed(2)}
            </div>

            <div>
                <strong>Estado:</strong>
                ${pago.estado}
            </div>

            <div>
                <strong>Teléfono:</strong>
                ${pago.telefono || "-"}
            </div>

        </div>


        <div class="voucher">

            <strong>
                📷 Voucher:
            </strong>

            <img
                src="${voucherUrl}"
                alt="Voucher de pago"
            >

        </div>


        <div class="acciones">

            <button
                class="btn-aprobar"
                onclick="aprobarPago(${pago.id_pago})"
            >
                ✅ Aprobar
            </button>


            <button
                class="btn-rechazar"
                onclick="rechazarPago(${pago.id_pago})"
            >
                ❌ Rechazar
            </button>

        </div>

    `;


    contenedor.appendChild(
        tarjeta
    );

}


// ========================================
// APROBAR PAGO
// ========================================

async function aprobarPago(
    idPago
) {

    const confirmar =
        confirm(
            "¿Está seguro de aprobar este pago?"
        );


    if (!confirmar) {
        return;
    }


    try {

        const respuesta =
            await fetch(
                `http://localhost:3000/api/pagos/${idPago}/aprobar`,
                {
                    method:
                        "PUT"
                }
            );


        const resultado =
            await respuesta.json();


        if (!respuesta.ok) {

            throw new Error(
                resultado.mensaje ||
                "No se pudo aprobar el pago."
            );

        }


        alert(
            "✅ Pago aprobado correctamente."
        );


        cargarPagosPendientes();


    } catch (error) {

        console.error(
            error
        );

        alert(
            "❌ " + error.message
        );

    }

}


// ========================================
// RECHAZAR PAGO
// ========================================

async function rechazarPago(
    idPago
) {

    const observacion =
        prompt(
            "Indique el motivo del rechazo:"
        );


    if (
        observacion === null
    ) {

        return;

    }


    if (
        observacion.trim() === ""
    ) {

        alert(
            "Debe indicar un motivo."
        );

        return;

    }


    try {

        const respuesta =
            await fetch(
                `http://localhost:3000/api/pagos/${idPago}/rechazar`,
                {
                    method:
                        "PUT",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body:
                        JSON.stringify({
                            observacion:
                                observacion.trim()
                        })
                }
            );


        const resultado =
            await respuesta.json();


        if (!respuesta.ok) {

            throw new Error(
                resultado.mensaje ||
                "No se pudo rechazar el pago."
            );

        }


        alert(
            "❌ Pago rechazado correctamente."
        );


        cargarPagosPendientes();


    } catch (error) {

        console.error(
            error
        );

        alert(
            "❌ " + error.message
        );

    }

}