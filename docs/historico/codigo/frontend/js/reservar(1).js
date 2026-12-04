const API_RESERVA = "http://localhost:3000/api";
const campoReserva = (id) => document.getElementById(id);
const camposCliente = { nombre: "nombres", apellido: "apellidos", telefono: "telefono", correo: "email", direccion: "direccion" };
let clienteActual = null;
let dniConsultado = "";
let serviciosReserva = [];
let consultando = false;
let enviando = false;
let solicitudGuardada = false;

document.addEventListener("DOMContentLoaded", () => {
    campoReserva("formulario-reserva").addEventListener("submit", solicitarCita);
    campoReserva("btn-buscar-dni").addEventListener("click", buscarCliente);
    campoReserva("acepto-terminos").addEventListener("change", actualizarBoton);
    campoReserva("dni").addEventListener("input", () => {
        dniConsultado = "";
        if (clienteActual) completarCliente(null);
        clienteActual = null;
        estadoReserva("mensaje-dni", "Busca tu DNI para recuperar tus datos o registrarte.");
        actualizarBoton();
    });
    campoReserva("adelanto").addEventListener("input", () => {
        campoReserva("adelanto-mostrado").textContent = (Number(campoReserva("adelanto").value) || 0).toFixed(2);
    });
    campoReserva("voucher").addEventListener("change", () => {
        const input = campoReserva("voucher");
        const archivo = input.files[0];
        const valido = !archivo || (/^image\/(jpeg|png|webp)$/.test(archivo.type) && archivo.size <= 5 * 1024 * 1024);
        input.setCustomValidity(valido ? "" : "Elige una imagen JPG, PNG o WEBP de hasta 5 MB.");
        if (!valido) input.reportValidity();
    });
    cargarSeleccion();
    actualizarBoton();
});

function estadoReserva(id, texto, tipo = "") {
    const nodo = campoReserva(id);
    nodo.textContent = texto;
    nodo.dataset.tipo = tipo;
}

function actualizarBoton() {
    const boton = campoReserva("btn-solicitar");
    boton.disabled = !campoReserva("acepto-terminos").checked || !serviciosReserva.length ||
        !dniConsultado || consultando || enviando || solicitudGuardada;
    boton.textContent = !clienteActual && dniConsultado ? "Registrar mis datos" : "Enviar solicitud de cita";
}

function completarCliente(cliente) {
    for (const [campo, propiedad] of Object.entries(camposCliente)) {
        const entrada = campoReserva(campo);
        entrada.value = cliente?.[propiedad] ?? "";
        entrada.readOnly = Boolean(cliente);
    }
}

async function buscarCliente() {
    const entrada = campoReserva("dni");
    const dni = entrada.value.trim();
    if (!/^\d{8}$/.test(dni)) {
        estadoReserva("mensaje-dni", "Introduce los 8 dígitos de tu DNI.", "error");
        entrada.focus();
        return;
    }
    const boton = campoReserva("btn-buscar-dni");
    consultando = true;
    boton.disabled = true;
    actualizarBoton();
    estadoReserva("mensaje-dni", "Buscando tu DNI…");
    try {
        const respuesta = await fetch(API_RESERVA + "/clientes/dni/" + dni);
        const resultado = await respuesta.json();
        if (entrada.value.trim() !== dni) return;
        if (respuesta.ok && resultado.encontrado && resultado.datos) {
            clienteActual = resultado.datos;
            dniConsultado = dni;
            completarCliente(clienteActual);
            estadoReserva("mensaje-dni", "Encontramos tus datos.");
        } else if (respuesta.status === 404 && resultado.encontrado === false) {
            if (clienteActual) completarCliente(null);
            clienteActual = null;
            dniConsultado = dni;
            estadoReserva("mensaje-dni", "Completa tus datos para registrarte y luego envía tu solicitud.");
        } else {
            throw new Error();
        }
    } catch {
        if (entrada.value.trim() === dni) {
            dniConsultado = "";
            estadoReserva("mensaje-dni", "No pudimos buscar tu DNI. Inténtalo de nuevo.", "error");
        }
    } finally {
        consultando = false;
        boton.disabled = false;
        actualizarBoton();
    }
}

async function cargarSeleccion() {
    const parametros = new URLSearchParams(location.search);
    for (const campo of ["fecha", "hora"]) {
        const entrada = campoReserva(campo);
        entrada.value = parametros.get(campo) ?? "";
        entrada.readOnly = Boolean(entrada.value);
    }
    const ids = new Set((parametros.get("servicios") ?? parametros.get("servicio") ?? "")
        .split(",").map(Number).filter((id) => Number.isInteger(id) && id > 0));
    const lista = campoReserva("lista-servicios");
    const tarjetas = campoReserva("tratamientos-reserva");
    if (!ids.size) {
        lista.textContent = "Elige tus tratamientos en el catálogo para continuar.";
        tarjetas.textContent = "Selecciona tus servicios en el catálogo del estudio.";
        return;
    }
    try {
        const respuesta = await fetch(API_RESERVA + "/servicios");
        const resultado = await respuesta.json();
        if (!respuesta.ok) throw new Error();
        const catalogo = Array.isArray(resultado) ? resultado : resultado.datos;
        const seleccion = catalogo.filter((servicio) => ids.has(Number(servicio.id_servicio)));
        if (seleccion.length !== ids.size || seleccion.some((s) => s.precio == null || !Number.isFinite(Number(s.precio)))) {
            lista.textContent = "Algún tratamiento ya no está disponible. Regresa al catálogo para actualizar tu selección.";
            tarjetas.textContent = "Revisa tu selección en el catálogo.";
            return;
        }
        let total = 0;
        let minutos = 0;
        let duracionesCompletas = true;
        lista.replaceChildren();
        tarjetas.replaceChildren();
        serviciosReserva = seleccion.map((servicio) => {
            const precio = Number(servicio.precio);
            total += Math.round(precio * 100);
            const duracion = valorCatalogo(servicio.duracion_minutos);
            duracionesCompletas &&= duracion !== null;
            minutos += duracion ?? 0;
            const fila = document.createElement("div");
            fila.className = "resumen-servicio";
            const foto = fotoCatalogo(servicio, "servicios");
            const imagen = document.createElement("img");
            imagen.className = "resumen-foto";
            imagen.alt = "";
            imagen.loading = "lazy";
            imagen.src = foto?.src ?? "assets/branding/isotipo-taupe.png";
            if (!foto) imagen.classList.add("resumen-sin-foto");
            imagen.addEventListener("error", () => {
                const referencia = foto && !foto.referencia ? fotoReferencia(servicio) : null;
                imagen.src = referencia ?? "assets/branding/isotipo-taupe.png";
                if (!referencia) imagen.classList.add("resumen-sin-foto");
            }, { once: true });
            const nombre = document.createElement("span");
            nombre.textContent = servicio.nombre;
            const monto = document.createElement("strong");
            monto.textContent = "S/ " + precio.toFixed(2);
            fila.append(imagen, nombre, monto);
            lista.append(fila);
            const tarjeta = document.createElement("article");
            const portada = imagen.cloneNode();
            portada.classList.remove("resumen-foto");
            portada.addEventListener("error", () => {
                portada.src = "assets/branding/isotipo-taupe.png";
                portada.classList.add("resumen-sin-foto");
            }, { once: true });
            const detalle = document.createElement("div");
            const titulo = document.createElement("h3");
            titulo.textContent = servicio.nombre;
            const precioDuracion = document.createElement("p");
            precioDuracion.textContent = monto.textContent + (duracion === null ? "" : " · " + duracion + " min");
            detalle.append(titulo, precioDuracion);
            if (servicio.descripcion) {
                const descripcion = document.createElement("p");
                descripcion.textContent = servicio.descripcion;
                detalle.append(descripcion);
            }
            tarjeta.append(portada, detalle);
            tarjetas.append(tarjeta);
            return { id_servicio: Number(servicio.id_servicio), cantidad: 1, precio_unitario: precio };
        });
        campoReserva("total-reserva").textContent = (total / 100).toFixed(2);
        const etiquetaDuracion = campoReserva("duracion-reserva");
        etiquetaDuracion.hidden = !duracionesCompletas;
        etiquetaDuracion.textContent = "Duración estimada · " + minutos + " min";
        actualizarBoton();
    } catch {
        lista.textContent = "No pudimos cargar los tratamientos. Recarga la página o vuelve al catálogo.";
        tarjetas.textContent = "No se pudieron mostrar los tratamientos elegidos.";
    }
}

async function enviarJson(ruta, datos, respaldo) {
    const respuesta = await fetch(API_RESERVA + ruta, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
    });
    const resultado = await respuesta.json();
    if (!respuesta.ok || resultado.ok === false) throw new Error(resultado.mensaje || respaldo);
    return resultado.datos;
}

async function solicitarCita(evento) {
    evento.preventDefault();
    if (campoReserva("btn-solicitar").disabled) return;
    const dni = campoReserva("dni").value.trim();
    if (dni !== dniConsultado) return;
    const entradaDni = campoReserva("dni");
    enviando = true;
    entradaDni.readOnly = true;
    campoReserva("btn-buscar-dni").disabled = true;
    actualizarBoton();

    try {
        if (!clienteActual) {
            estadoReserva("estado-solicitud", "Registrando tus datos…");
            const datos = Object.fromEntries(Object.entries(camposCliente).map(([campo, propiedad]) =>
                [propiedad, campoReserva(campo).value.trim()]
            ));
            clienteActual = await enviarJson("/clientes", { dni, ...datos }, "No pudimos registrar tus datos.");
            completarCliente(clienteActual);
            estadoReserva("mensaje-dni", "Tus datos están registrados.");
            estadoReserva("estado-solicitud", "Revisa el resumen y pulsa «Enviar solicitud de cita» para continuar.", "resultado");
            return;
        }

        const comprobante = campoReserva("voucher").files[0];
        const monto = campoReserva("adelanto").value;
        estadoReserva("estado-solicitud", "Enviando tu solicitud…");
        const cita = await enviarJson("/citas", {
            id_cliente: clienteActual.id_cliente,
            id_trabajador: null,
            fecha: campoReserva("fecha").value,
            hora_inicio: campoReserva("hora").value,
            observaciones: "",
            servicios: serviciosReserva
        }, "No pudimos registrar tu solicitud.");
        solicitudGuardada = true;
        estadoReserva("estado-solicitud", "Registrando el adelanto…");
        const pago = new FormData();
        pago.append("id_cita", cita.id_cita);
        pago.append("metodo_pago", "YAPE");
        pago.append("monto", monto);
        pago.append("voucher", comprobante);
        const respuesta = await fetch(API_RESERVA + "/pagos", { method: "POST", body: pago });
        if (!respuesta.ok || (await respuesta.json()).ok === false) throw new Error();
        campoReserva("voucher").value = "";
        estadoReserva("estado-solicitud", "Solicitud registrada. El estudio confirmará la cita después de validar tu adelanto.", "resultado");
    } catch (error) {
        const mensaje = solicitudGuardada
            ? "La solicitud se registró, pero el adelanto quedó sin registrar. Contacta al estudio antes de volver a enviar la solicitud."
            : (error instanceof TypeError || !error.message ? "No pudimos completar el envío. Comprueba tu conexión e inténtalo de nuevo." : error.message);
        estadoReserva("estado-solicitud", mensaje, "error");
    } finally {
        enviando = false;
        entradaDni.readOnly = solicitudGuardada;
        campoReserva("btn-buscar-dni").disabled = solicitudGuardada;
        actualizarBoton();
    }
}
