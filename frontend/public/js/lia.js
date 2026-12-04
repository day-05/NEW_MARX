const API_LIA = "/api";

// Elementos del chat (mismos IDs que tu HTML)
const botonLia = document.getElementById("lia-boton");
const ventanaLia = document.getElementById("lia-ventana");
const cerrarLia = document.getElementById("lia-cerrar");
const formularioLia = document.getElementById("lia-formulario");
const entradaLia = document.getElementById("lia-entrada");
const mensajesLia = document.getElementById("lia-mensajes");

const sesionLia = crypto.randomUUID();

const abrirLia = document.getElementById("lia-abrir");
const irReservaLia = document.getElementById("lia-ir-reserva");
const accionesLia = [...document.querySelectorAll("[data-lia-pregunta]")];
const enviarLia = formularioLia.querySelector('button[type="submit"]');
const bienvenidaLia = document.getElementById("lia-bienvenida");
const sugerenciasLia = document.getElementById("lia-sugerencias");
const contenidoLia = ventanaLia.querySelector(".lia-contenido");
let disparadorLia = botonLia;

function mostrarChatLia(visible, disparador = disparadorLia, enfocarEntrada = true) {
    ventanaLia.hidden = !visible;
    for (const boton of [botonLia, abrirLia]) boton.setAttribute("aria-expanded", String(visible));
    botonLia.setAttribute("aria-label", visible ? "Cerrar chat con LÍA" : "Abrir chat con LÍA");
    if (visible) {
        disparadorLia = disparador;
        (enfocarEntrada && !entradaLia.disabled ? entradaLia : cerrarLia).focus();
    } else {
        disparador.focus();
    }
}

botonLia.addEventListener("click", () => mostrarChatLia(ventanaLia.hidden, botonLia));
abrirLia.addEventListener("click", () => mostrarChatLia(true, abrirLia));
cerrarLia.addEventListener("click", () => mostrarChatLia(false));
irReservaLia.addEventListener("click", () => {
    mostrarChatLia(false, botonLia);
    document.getElementById("titulo-reserva").focus({ preventScroll: true });
});
ventanaLia.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") mostrarChatLia(false);
});
for (const boton of accionesLia) {
    boton.addEventListener("click", () => {
        if (ventanaLia.hidden) mostrarChatLia(true, boton, false);
        enviarMensajeLia(boton.dataset.liaPregunta);
    });
}

// Mostrar mensajes (textContent = seguro contra HTML inyectado)
function mostrarMensajeLia(texto, tipo) {
    const mensaje = document.createElement("div");
    mensaje.classList.add("lia-mensaje", tipo === "cliente" ? "lia-cliente" : "lia-asistente");
    mensaje.textContent = texto;
    mensajesLia.appendChild(mensaje);
    if (!ventanaLia.hidden) contenidoLia.scrollTop = mensajesLia.offsetTop + mensajesLia.offsetHeight - contenidoLia.clientHeight;
    return mensaje;
}

async function responderLia(mensaje) {
    const headers = { "Content-Type": "application/json" };
    const accesoCliente = sessionStorage.getItem("yulisa-portal-cliente");
    if (accesoCliente) headers["X-Cliente-Token"] = accesoCliente;
    const respuesta = await fetch(API_LIA + "/lia/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({ mensaje, sesion: sesionLia }),
        signal: AbortSignal.timeout(24000)
    });
    if (!respuesta.ok) throw new Error("No se pudo consultar LÍA.");
    return respuesta.json();
}

function mostrarRespuestaLia(datos) {
    const mensaje = mostrarMensajeLia(datos.respuesta, "asistente");
    const enlace = datos.enlace;
    if (enlace && /^(?:reservar\.html\?|tienda\.html(?:\?bolsa=1)?$|seguimiento\.html$|mis-citas\.html$|index\.html#servicios$)/.test(enlace.ruta)) {
        const accion = document.createElement("a");
        accion.href = enlace.ruta;
        accion.textContent = enlace.etiqueta;
        mensaje.append(document.createElement("br"), accion);
        contenidoLia.scrollTop = contenidoLia.scrollHeight;
    }
}

formularioLia.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviarMensajeLia(entradaLia.value.trim());
});
entradaLia.addEventListener("input", actualizarEnvioLia);

function actualizarEnvioLia() {
    enviarLia.disabled = entradaLia.disabled || !entradaLia.value.trim();
}

async function enviarMensajeLia(texto) {
    if (!texto || entradaLia.disabled) return;
    bienvenidaLia.hidden = true;
    sugerenciasLia.removeAttribute("data-inicial");
    sugerenciasLia.open = false;
    mostrarMensajeLia(texto, "cliente");
    entradaLia.value = "";
    const controles = [entradaLia, enviarLia, ...accionesLia];
    controles.forEach((control) => { control.disabled = true; });
    const indicador = mostrarMensajeLia("LÍA está preparando tu respuesta…", "asistente");
    indicador.classList.add("lia-escribiendo");
    try {
        const respuesta = await responderLia(texto);
        indicador.remove();
        mostrarRespuestaLia(respuesta);
    } catch {
        indicador.remove();
        mostrarMensajeLia("No pude responder ahora. Intenta enviar tu pregunta de nuevo.", "asistente");
    } finally {
        controles.forEach((control) => { control.disabled = false; });
        actualizarEnvioLia();
        if (!ventanaLia.hidden && document.activeElement === document.body) entradaLia.focus();
    }
}
