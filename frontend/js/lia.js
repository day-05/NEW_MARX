const API_LIA = "http://localhost:3000/api";

// Elementos del chat (mismos IDs que tu HTML)
const botonLia = document.getElementById("lia-boton");
const ventanaLia = document.getElementById("lia-ventana");
const cerrarLia = document.getElementById("lia-cerrar");
const formularioLia = document.getElementById("lia-formulario");
const entradaLia = document.getElementById("lia-entrada");
const mensajesLia = document.getElementById("lia-mensajes");

// Memoria de la conversación actual
const crearEstado = () => ({
    nombre: null,        // nombre del cliente
    servicio: null,      // último servicio del que se habló
    dia: null,           // día pedido para la cita
    hora: null,          // hora o turno pedido
    esperando: null,     // qué espera Lia que responda el cliente
    ultimoTema: null,    // último eje conversacional
    preferencia: null,   // ej. "rapido", "economico", "relajante", "evento"
    turnos: 0,           // cuántos mensajes lleva el cliente
    ultimas: {},         // última variante usada por categoría (evita repetir)
    fueraDeTema: 0       // cuántas veces se salió del rubro
});

let estado = crearEstado();
let historialChat = [];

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

// API: servicios reales (con caché de 60 s para no pedirlos en cada mensaje)
let cacheServicios = { datos: [], momento: 0 };
async function obtenerServiciosLia() {
    const ahora = Date.now();
    if (cacheServicios.datos.length && ahora - cacheServicios.momento < 60000) {
        return cacheServicios.datos;
    }
    const respuesta = await fetch(`${API_LIA}/servicios`);
    if (!respuesta.ok) {
        throw new Error("No se pudieron consultar los servicios.");
    }
    const resultado = await respuesta.json();
    const datos = (resultado.datos || []).map((s) => ({ ...s, nombre: limpiarNombre(s.nombre) }));
    cacheServicios = { datos, momento: ahora };
    return cacheServicios.datos;
}

// Utilidades de lenguaje
const normalizar = (t) =>
    String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

// Elige una variante al azar sin repetir la última usada en esa categoría
function elegir(clave, opciones) {
    const previa = estado.ultimas[clave];
    const candidatas = opciones.length > 1 ? opciones.filter((o) => o !== previa) : opciones;
    const elegida = candidatas[Math.floor(Math.random() * candidatas.length)];
    estado.ultimas[clave] = elegida;
    return elegida;
}

// Usa el nombre solo a veces, para que no suene robótico
function n(probabilidad = 0.45) {
    return estado.nombre && Math.random() < probabilidad ? ` ${estado.nombre}` : "";
}

const dinero = (v) => `S/ ${Number(v).toFixed(2)}`;
const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

// Quita números raros de los nombres ("botox mujer 66666666") y pone mayúsculas
function limpiarNombre(nombre) {
    return String(nombre)
        .replace(/\b\d{4,}\b/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");
}

// Devuelve la palabra tal como la escribió el cliente (con ñ y tildes)
function palabraOriginal(original, normalizada) {
    const encontrada = original
        .split(/\s+/)
        .map((w) => w.replace(/[^\p{L}]/gu, ""))
        .find((w) => normalizar(w) === normalizada);
    return encontrada || normalizada;
}

// Corrector de errores de escritura (incluye términos peruanos y de salón)
const VOCAB = [
    "alisado", "alisados", "laceado", "planchado", "botox", "cejas", "pestanas", "maquillaje", "maquillar",
    "peinado", "peinados", "peinar", "tintes", "tinte", "rayitos", "iluminaciones", "balayage", "manicure",
    "pedicure", "keratina", "depilacion", "masaje", "masajes", "facial", "limpieza", "tratamiento",
    "tratamientos", "cabello", "servicios", "servicio", "precios", "precio", "horario", "horarios",
    "reservar", "reserva", "futbol", "extraterrestres", "extraterrestre", "gracias", "cumpleanos", "novia",
    "corte", "cortes", "telefono", "whatsapp", "ubicacion", "direccion", "promocion", "descuento", "estetica",
    "belleza", "salon", "negocio", "presidente", "politica", "pelicula", "musica", "programacion", "tarea",
    "examen", "tienes", "tienen", "frizz", "seco", "danado", "rapido", "economico", "barato", "regalo",
    "duele", "dura", "manana", "sabado", "viernes", "huanuco", "yape", "plin", "promocion", "matrimonio"
];
const VOCAB_SET = new Set(VOCAB);

function distancia(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    const tabla = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) tabla[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const costo = a[i - 1] === b[j - 1] ? 0 : 1;
            tabla[i][j] = Math.min(tabla[i - 1][j] + 1, tabla[i][j - 1] + 1, tabla[i - 1][j - 1] + costo);
        }
    }
    return tabla[a.length][b.length];
}

function arreglarErrores(texto) {
    return texto.split(" ").map((palabra) => {
        const limpia = palabra.replace(/[^a-z0-9]/g, "");
        if (limpia.length < 5 || VOCAB_SET.has(limpia) || STOP.has(limpia)) return palabra;
        const tolerancia = limpia.length >= 8 ? 2 : 1;
        let mejor = null;
        let mejorDistancia = tolerancia + 1;
        for (const v of VOCAB) {
            if (v[0] !== limpia[0]) continue;
            const d = distancia(limpia, v);
            if (d < mejorDistancia) {
                mejor = v;
                mejorDistancia = d;
            }
        }
        return mejor ? palabra.replace(limpia, mejor) : palabra;
    }).join(" ");
}

// Detección de nombre (usa el texto ORIGINAL para conservar la ñ)
const NO_SON_NOMBRES = new Set([
    "de", "del", "la", "el", "una", "un", "nueva", "nuevo", "clienta", "cliente", "muy", "bien", "mal",
    "yo", "tu", "hola", "alergica", "alergico", "estudiante", "mama", "papa", "joven", "madre", "hombre",
    "mujer", "peruana", "peruano", "huanuquena", "huanuqueno", "novia", "primera", "si", "no", "gracias",
    "ok", "oye", "buenas", "buenos", "dias", "tardes", "noches", "quiero", "necesito", "busco", "para", "por", "favor"
]);

function detectarNombre(original) {
    const m = original.match(/\b(?:me llamo|mi nombre es|soy|dime|llamame|puedes llamarme)\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,20})(?:\s+[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,20})?\s*[.!,]?\s*$/i);
    if (m && !NO_SON_NOMBRES.has(normalizar(m[1]))) return mayuscula(m[1]);
    return null;
}

// Si el cliente solo responde una palabra tras el saludo inicial ("Ana"), asumimos que es su nombre
function nombreSuelto(original, mensaje) {
    if (estado.nombre || estado.turnos > 1) return null;
    const limpio = original.trim().replace(/[.!¡]/g, "");
    if (/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,20}$/.test(limpio) && !NO_SON_NOMBRES.has(mensaje.replace(/[.!¡]/g, ""))) {
        return mayuscula(limpio);
    }
    return null;
}

// Detección de día y hora para la cita (incluye expresiones peruanas: "hoy día", "ahorita", "de pasada")
const DIAS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
function extraerDia(m) {
    if (/\bpasado manana\b/.test(m)) return "pasado mañana";
    if (/\b(hoy dia|hoy mismo|hoy|ahorita)\b/.test(m)) return "hoy";
    if (/\bmanana\b/.test(m) && !/\b(en|por|de) la manana\b/.test(m)) return "mañana";
    for (const d of DIAS) {
        if (new RegExp(`\\b${d}\\b`).test(m)) return d === "miercoles" ? "miércoles" : d === "sabado" ? "sábado" : d;
    }
    const fecha = m.match(/\b(\d{1,2})\s*(?:\/|-|de)\s*(\d{1,2}|enero|febrero|marzo|abril|mayo|junio|julio|agosto|setiembre|septiembre|octubre|noviembre|diciembre)\b/);
    if (fecha) return `${fecha[1]} de ${fecha[2]}`;
    return null;
}

function extraerHora(m) {
    const exacta = m.match(/\b(?:a las |tipo |como a las |eso de las )?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|h|hrs)?\b/);
    if (exacta && (exacta[3] || exacta[2] || /\b(a las|tipo|como a las|eso de las)\b/.test(m))) {
        let h = parseInt(exacta[1], 10);
        const min = exacta[2] || "00";
        const sufijo = (exacta[3] || "").replace(/\./g, "");
        if (sufijo === "pm" && h < 12) h += 12;
        if (h >= 1 && h <= 7 && !sufijo) h += 12; // "a las 4" en un salón = 4 p.m.
        if (h >= 0 && h <= 23) return `${String(h).padStart(2, "0")}:${min}`;
    }
    if (/\b(en|por|de) la manana\b/.test(m)) return "en la mañana";
    if (/\b(en|por|de) la tarde\b/.test(m) || /\btarde\b/.test(m)) return "en la tarde";
    if (/\b(en|por|de) la noche\b/.test(m)) return "al final de la tarde";
    return null;
}

// Búsqueda flexible de servicios con puntaje y modismos peruanos/huanuqueños
const STOP = new Set([
    "para", "con", "que", "quiero", "necesito", "hacer", "hacerme", "me", "un", "una", "el", "la", "los", "las",
    "de", "del", "por", "favor", "cuanto", "cuesta", "precio", "precios", "servicio", "servicios", "tienen",
    "hay", "y", "o", "en", "al", "mi", "tu", "su", "se", "es", "lo", "si", "no", "les", "ustedes", "puedo",
    "podria", "quisiera", "saber", "info", "informacion", "sobre", "algo", "ver", "dame", "dime", "hola",
    "como", "cual", "cuales", "otro", "otra", "tambien", "ahora", "ahorita", "bien", "solo", "ya", "mas", "muy",
    "ps", "pues", "pe", "oe", "oya", "amiga", "senorita", "joven", "disculpa", "pasada"
]);

// Diccionario de sinónimos + habla cotidiana en Perú / Huánuco
const SINONIMOS = {
    unas: ["manicure", "pedicure", "unas", "esmalt", "gel", "acril", "semipermanente"],
    manito: ["manicure"],
    manitos: ["manicure"],
    manos: ["manicure"],
    pies: ["pedicure"],
    patitas: ["pedicure"],
    esmaltado: ["manicure", "pedicure", "esmalt"],
    acrilicas: ["manicure", "acril", "unas"],
    pelo: ["cabello", "corte", "tinte", "peinado", "alisado", "tratamiento"],
    cabello: ["cabello", "corte", "tinte", "peinado", "alisado", "tratamiento"],
    peluqueria: ["corte", "cabello", "peinado"],
    corte: ["corte"],
    cortar: ["corte"],
    cortarme: ["corte"],
    puntas: ["corte", "tratamiento"],
    flequillo: ["corte"],
    cerquillo: ["corte"], // muy usado en Perú para flequillo
    tinte: ["tinte", "color", "mechas", "balayage", "coloracion"],
    tenir: ["tinte", "color"],
    pintar: ["tinte", "color", "unas"],
    pintado: ["tinte", "color"],
    rayitos: ["mechas", "balayage", "tinte", "iluminacion"], // término clásico en Perú
    iluminaciones: ["mechas", "balayage", "tinte"],
    mechas: ["mechas", "balayage", "tinte"],
    balayage: ["balayage", "mechas", "tinte"],
    canas: ["tinte", "color"],
    alisar: ["alisado", "keratina", "botox", "laceado"],
    alisado: ["alisado", "keratina", "botox", "laceado"],
    laceado: ["alisado", "keratina", "botox", "laceado"], // muy común en Perú
    planchado: ["peinado", "alisado", "cepillado"],
    cepillado: ["peinado"],
    liso: ["alisado", "keratina", "laceado"],
    keratina: ["keratina", "alisado", "laceado"],
    botox: ["botox", "alisado"],
    peinar: ["peinado"],
    peinado: ["peinado"],
    ondulado: ["peinado"],
    ondas: ["peinado"],
    moño: ["peinado"],
    mono: ["peinado"],
    cejas: ["ceja", "diseno", "laminado", "henna"],
    cejitas: ["ceja", "diseno", "laminado", "henna"],
    pestanas: ["pestana", "lifting", "extension"],
    pestanitas: ["pestana", "lifting", "extension"],
    rizado: ["pestana", "lifting"],
    maquillar: ["maquillaje"],
    maquillaje: ["maquillaje"],
    novia: ["novia", "maquillaje", "peinado"],
    matri: ["novia", "maquillaje", "peinado"],
    promo: ["maquillaje", "peinado"],
    facial: ["facial", "limpieza", "rostro"],
    limpieza: ["limpieza", "facial"],
    cara: ["facial", "limpieza"],
    rostro: ["facial", "limpieza"],
    cutis: ["facial", "limpieza"],
    mascarilla: ["facial", "limpieza", "tratamiento"],
    masaje: ["masaje", "relaj"],
    masajito: ["masaje", "relaj"],
    depilar: ["depilacion", "cera"],
    depilada: ["depilacion", "cera"],
    depilacion: ["depilacion", "cera"],
    cera: ["cera", "depilacion"],
    bozo: ["depilacion", "cera"],
    hidratacion: ["hidrata", "tratamiento"],
    caida: ["tratamiento", "anticaida"],
    frizz: ["alisado", "keratina", "botox", "tratamiento", "laceado"],
    esponjado: ["alisado", "keratina", "botox", "tratamiento"],
    seco: ["tratamiento", "hidrata", "botox", "keratina"],
    maltratado: ["tratamiento", "botox", "keratina", "hidrata"],
    danado: ["tratamiento", "botox", "keratina", "hidrata"],
    horquilla: ["corte", "tratamiento", "hidrata"] // puntas abiertas en Perú
};

function raiz(p) {
    return p.length > 4 ? p.replace(/(es|s)$/, "") : p;
}

function buscarServicios(mensaje, servicios) {
    const tokens = mensaje.split(/[^a-z0-9ñ]+/).filter((t) => t.length > 2 && !STOP.has(t));
    if (!tokens.length) return [];
    const puntuados = servicios.map((servicio) => {
        const nombre = normalizar(servicio.nombre);
        let puntos = 0;
        for (const t of tokens) {
            if (nombre.includes(raiz(t))) puntos += 3;
            const sin = SINONIMOS[t] || SINONIMOS[raiz(t)];
            if (sin && sin.some((s) => nombre.includes(s))) puntos += 2;
        }
        return { servicio, puntos };
    }).filter((x) => x.puntos > 0);
    if (!puntuados.length) return [];
    const maximo = Math.max(...puntuados.map((x) => x.puntos));
    return puntuados.filter((x) => x.puntos === maximo).map((x) => x.servicio).slice(0, 4);
}

// Tip breve y humano según el tipo de servicio encontrado (orientación general de belleza)
function consejoPorServicio(nombreServicio) {
    const nom = normalizar(nombreServicio);
    if (/(alisado|laceado|keratina|botox)/.test(nom)) {
        return "Como tip, te ayuda ir con el cabello limpio y seco para aprovechar mejor el tiempo en el salón.";
    }
    if (/(tinte|color|mechas|balayage)/.test(nom)) {
        return "Un consejo: si no te lavas el cabello el mismo día antes del tinte, el cuero cabelludo queda más protegido.";
    }
    if (/(facial|limpieza)/.test(nom)) {
        return "Lo ideal es ir sin maquillaje pesado para que aproveches la sesión al máximo.";
    }
    if (/(maquillaje|peinado|novia)/.test(nom)) {
        return "Si tienes una foto de referencia de lo que te gusta, llévala para dejarlo tal cual lo imaginas.";
    }
    if (/(manicure|pedicure|unas)/.test(nom)) {
        return "Si llevas esmalte anterior o gel, avisa al coordinar para calcular bien tu tiempo.";
    }
    return "";
}

// Detecta preferencias y necesidades del cliente para adaptar el tono y las sugerencias
function detectarPreferencia(mensaje) {
    if (/\b(barato|economico|economica|caro|presupuesto|alcanza|comodo|comoda|no tan caro|accesible)\b/.test(mensaje)) return "economico";
    if (/\b(rapido|rapida|apuro|apurada|urgente|pocos minutos|sin demora|hoy mismo|al toque|de pasada)\b/.test(mensaje)) return "rapido";
    if (/\b(relajar|relajante|descansar|consentir|mimar|desestresar|engreir)\b/.test(mensaje)) return "relajante";
    if (/\b(boda|matri|matrimonio|novia|graduacion|promocion|fiesta|cumple|cumpleanos|evento|sesion|fotos|bautizo|quince)\b/.test(mensaje)) return "evento";
    if (/\b(regalo|sorpresa|voucher|vale|para mi mama|para mi pareja|para un amigo|para una amiga)\b/.test(mensaje)) return "regalo";
    return null;
}

function filtrarPorPreferencia(servicios, preferencia) {
    if (!preferencia || !servicios.length) return servicios;
    const copia = [...servicios];
    if (preferencia === "economico") {
        return copia.sort((a, b) => Number(a.precio) - Number(b.precio)).slice(0, 4);
    }
    if (preferencia === "rapido") {
        return copia.sort((a, b) => Number(a.duracion_minutos) - Number(b.duracion_minutos)).slice(0, 4);
    }
    return copia.slice(0, 4);
}

// Detectores de intención (sobre texto normalizado)
const RE = {
    despedida: /\b(chau|chao|adios|hasta luego|nos vemos|bye|me voy|hasta manana|cuidate)\b/,
    gracias: /\b(gracias|muchas gracias|te agradezco|mil gracias|thanks|grax)\b/,
    saludo: /^(hola|holi|holaa+|buenos dias|buenas tardes|buenas noches|buenas|hey|saludos|que tal|ola|habla)\b/,
    estado: /\b(como estas|como te va|como andas|que tal estas|como amaneciste|todo bien|que haces)\b/,
    identidad: /\b(quien eres|como te llamas|tu nombre|eres (un |una )?(robot|bot|ia|persona|humana|real)|eres humana|hablo con (una )?(persona|alguien|robot|maquina)|eres de verdad|que eres)\b/,
    horario: /\b(horario|horarios|a que hora|hasta que hora|desde que hora|atienden|abren|cierran|abierto|cerrado|dias de atencion|domingos?|feriados?)\b/,
    contacto: /\b(numero|llamar|llamarlos|contacto|telefono|celular|whatsapp|wasap|wsp|correo|email|instagram|facebook|redes)\b/,
    ubicacion: /\b(donde (estan|queda|quedan|es)|ubicacion|direccion|como llego|como llegar|referencia|local|huanuco|centro|plaza)\b/,
    pago: /\b(pago|pagar|yape|plin|tarjeta|efectivo|transferencia|aceptan|adelanto|deposito)\b/,
    promo: /\b(promo|promocion|promociones|oferta|ofertas|descuento|descuentos|combo|paquete)\b/,
    reserva: /\b(reserv\w*|cita|citas|agendar|agenda|separar|turno|apartar|disponibilidad|disponible|quiero ir|puedo ir|atenderme|atiendan|sacar cita)\b/,
    lista: /\b(servicios|ofrecen|catalogo|lista|precios|tarifas|que hacen|que tienen|que servicios|que ofrecen|menu|todo lo que tienen)\b/,
    tratamiento: /\b(tratamiento|tratamientos|cambio de look|look|recomiendas|recomiendan|recomendacion|que me sugieres|aconsejas|sugerencia|que me hago)\b/,
    precioGen: /\b(cuanto (cuesta|cobran|sale|es|vale|me cobran|esta)|precio|costo|vale)\b/,
    duracion: /\b(cuanto (dura|demora|tarda|se demora|toma)|duracion|tiempo)\b/,
    dudaCuidado: /\b(duele|doler|maltrata|malogra|sirve|funciona|cuanto aguanta|cuidados|despues de|antes de|apto|para todo tipo)\b/,
    emocion: /\b(triste|estresada|estresado|estres|cansada|cansado|agotada|deprimida|ansiosa|ansioso|mal dia|fatal|aburrida|aburrido|nerviosa|nervioso)\b/,
    felicidad: /\b(feliz|contenta|contento|emocionada|emocionado|cumple|cumpleanos|aniversario|graduacion|boda|matri|matrimonio|quinceanos|fiesta|evento|bautizo)\b/,
    risa: /^(j[aeiou]+j[aeiou]*|ja+|je+j[ei]+|ji+j[ij]+|xd+|lol|jajaja\w*|hahaha\w*|:\)|😂|🤣)+$/,
    afirmar: /^(si|sii+|sip|claro|dale|ok|okey|okay|vale|listo|esta bien|por favor|de una|por supuesto|obvio|yes|bueno|ya|ya pues|bien|perfecto|genial|chevere|fino|bacan)\b/,
    negar: /^(no|nop|nel|ahora no|mejor no|luego|despues|todavia no|por ahora no|nada)\b/,
    insulto: /\b(estupida|tonta|inutil|idiota|imbecil|basura|malograda|mierda|carajo|puta|pendeja|huevona|cojuda)\b/,
    ayuda: /\b(ayuda|ayudame|que puedo hacer|que puedes hacer|que haces|que sabes hacer|para que sirves|en que (me )?(puedes |podrias )?(me )?ayud\w*|con que (me )?(puedes )?ayud\w*)\b/,
    alcance: /\b(solo sabes|solo hablas|solo (de|acerca|sobre) (este|el|tu|del) (negocio|salon)|unicamente|de que (mas )?(sabes|hablas)|sabes (de|algo|acerca|sobre|mas)|que sabes)\b/,
    noSabe: /\b(no sabes|no te sabes|no entiendes|no me entiendes|no sirves|no entendiste|no sabes nada)\b/
};

// Temas fuera del rubro de belleza
const TEMAS_AJENOS = [
    { tema: "deportes", re: /\b(futbol|partido|seleccion|messi|champions|mundial|voley|nba|gol|alianza|universitario|cristal|leon de huanuco)\b/ },
    { tema: "política", re: /\b(politica|presidente|elecciones|congreso|gobierno|votar|candidato|alcalde)\b/ },
    { tema: "tecnología", re: /\b(programar|programacion|codigo|computadora|laptop|celular nuevo|iphone|windows|python|javascript|excel)\b/ },
    { tema: "estudios", re: /\b(tarea|examen|universidad|colegio|ensayo|matematica|fisica|quimica|historia|resumen|unheval|udh)\b/ },
    { tema: "finanzas", re: /\b(bitcoin|criptomoneda|acciones|bolsa|prestamo|banco|dolar|inversion|soles)\b/ },
    { tema: "salud", re: /\b(medicina|pastilla|doctor|enfermedad|dolor|fiebre|covid|dieta|medicamento|embarazo)\b/ },
    { tema: "clima", re: /\b(clima|lluvia|llueve|temperatura|pronostico|va a llover|calor|frio)\b/ },
    { tema: "comida", re: /\b(receta|comida|almuerzo|cocinar|pizza|ceviche|restaurante|pollo|pachamanca|picante de cuy)\b/ },
    { tema: "entretenimiento", re: /\b(pelicula|serie|netflix|cancion|musica|cantante|novela|videojuego|juego)\b/ },
    { tema: "ciencia", re: /\b(extraterrestres?|ovni|ovnis|aliens?|universo|planetas?|marte|espacio|galaxia|dinosaurios?|fantasmas?|dios|religion|signo|horoscopo)\b/ },
    { tema: "chiste", re: /\b(chiste|adivinanza|cuentame algo|dime algo gracioso)\b/ },
    { tema: "general", re: /\b(capital de|quien (gano|descubrio|invento)|cuanto es \d|\d+\s*[\+\-\*x\/]\s*\d+)\b/ }
];

// Bloques de respuesta
function formatearLista(servicios) {
    return servicios
        .map((s) => `• ${s.nombre} (${dinero(s.precio)} · ${s.duracion_minutos} min)`)
        .join("\n");
}

function detalleServicio(s) {
    const extra = estado.preferencia === "rapido"
        ? " Es una opción al toque para tu tiempo."
        : estado.preferencia === "economico"
            ? " Se acomoda súper bien si buscas cuidar tu presupuesto."
            : estado.preferencia === "evento"
                ? " Queda regio para lucir impecable en tu ocasión especial."
                : "";
    const tip = consejoPorServicio(s.nombre);
    const bloqueTip = tip ? ` ${tip}` : "";

    return elegir("detalle", [
        `¡Qué buena elección${n()}! 💗 El servicio de ${s.nombre} está en ${dinero(s.precio)} y toma alrededor de ${s.duracion_minutos} minutos.${extra}${bloqueTip}`,
        `Mira${n()}, ${s.nombre} cuesta ${dinero(s.precio)} y dura aproximadamente ${s.duracion_minutos} minutos.${extra}${bloqueTip} ✨`,
        `Te cuento: ${s.nombre} sale ${dinero(s.precio)} y te toma unos ${s.duracion_minutos} minutos en el salón.${extra}${bloqueTip} 💅`
    ]);
}

function orientacionSinDatoEnBD(asunto, servicios) {
    const sugerencias = servicios.length
        ? `\n\nMientras tanto, estas son opciones que sí tenemos registradas y salen bastante:\n${formatearLista(servicios.slice(0, 3))}`
        : "";
    return elegir("sin_dato_bd", [
        `Te soy bien sincera${n()}: sobre "${asunto}" no tengo un dato exacto registrado aquí, y prefiero no inventarte algo que no sea 💗. Lo mejor es confirmarlo directo con el salón aquí en Huánuco antes de cerrar tu turno.${sugerencias}\n\n¿Te llama la atención alguno de estos o vamos armando tu cita?`,
        `Mira${n()}, el detalle exacto de "${asunto}" no me aparece en la lista que manejo por aquí 🌸. Para darte una respuesta segura, te recomiendo consultarlo directo con el equipo del salón.${sugerencias}\n\n¿Te ayudo con algún servicio o prefieres separar un horario?`
    ]);
}

function respuestaFueraDeTema(tema) {
    estado.fueraDeTema++;
    estado.ultimoTema = "fuera_de_tema";

    if (estado.fueraDeTema >= 3) {
        return elegir("fuera_insiste", [
            `Jeje${n()}, ya veo que hoy estás con ganas de conversar de todo 😄. De verdad, yo solo sé de belleza y del salón de Yulisa aquí en Huánuco. Si quieres, te cuento qué servicios tenemos o vemos una cita. 💗`,
            `Me encantaría ayudarte con eso${n()}, pero ahí sí me pierdo por completo 🙈. Lo mío es el mundo de la belleza: cortes, tintes, laceados, uñas y más. ¿Te muestro qué tenemos?`
        ]);
    }

    const porTema = {
        "deportes": "De deportes no estoy muy enterada, la verdad 😅. Yo me especializo en dejarte regia.",
        "política": "Uy, de política prefiero no meterme, y además no estoy enterada 🙈. Lo mío es la belleza.",
        "tecnología": "De temas técnicos no sé mucho, yo soy asesora de belleza del salón de Yulisa 💻💗.",
        "estudios": "Con tareas y estudios no te podría ayudar, yo paro entre tintes, cortes y tratamientos 📚😅.",
        "finanzas": "De dinero e inversiones no sé nada, lo único que manejo al revés y al derecho son los precios del salón 😄.",
        "salud": "Para temas de salud lo mejor es consultar con un médico, yo solo me encargo de belleza y cuidado personal 💗.",
        "clima": "No sé cómo estará el clima ahorita afuera en Huánuco ☁️, pero con sol o lluvia un buen tratamiento capilar siempre cae bien.",
        "comida": "Jaja, de cocina no sé nada 🍽️. Mi especialidad es otra: que salgas del salón sintiéndote linda.",
        "entretenimiento": "De películas y música no estoy muy al día 🎬, yo vivo pendiente de tendencias de belleza.",
        "chiste": "Jeje, de chistes no soy tan buena, pero te aseguro que engreírte un rato en el salón te saca más de una sonrisa 😄💗.",
        "ciencia": "Uy, de ese tema no estoy enterada 👽😄. Yo me dedico a la belleza y al salón de Yulisa.",
        "general": "Eso se me escapa, mi mundo es el de la belleza y el salón de Yulisa 🌸."
    };

    const cierre = elegir("fuera_cierre", [
        "¿Te cuento qué servicios tenemos?",
        "Pero si quieres renovar tu look, ahí sí te ayudo al toque. ¿Qué te gustaría hacerte?",
        "Cuéntame, ¿buscas algún servicio o quieres ver los precios?"
    ]);
    estado.esperando = "ver_lista";
    return `${porTema[tema] || porTema.general} ${cierre}`;
}

function respuestaGenericaNoEntiendo(original, mensaje) {
    estado.esperando = "ver_lista";
    estado.ultimoTema = "aclaracion";

    if (mensaje.length <= 3) {
        return elegir("aclarar", [
            `¿Me cuentas un poquito más${n()}? 💗`,
            `Dime con confianza${n()} en qué te puedo ayudar 🌸`
        ]);
    }

    const candidata = mensaje.split(" ").find((t) => t.length >= 6 && !STOP.has(t));
    const tema = mensaje.split(" ").length <= 6 && candidata ? palabraOriginal(original, candidata) : null;
    if (tema) {
        return elegir("fuera_tema_palabra", [
            `Sobre "${tema}" no tengo información aquí, la verdad 🙈. Soy la asistente del salón de Yulisa en Huánuco, así que lo mío son los servicios, precios, horarios y orientación para citas. ¿Te muestro lo que tenemos?`,
            `Uy${n()}, de "${tema}" no manejo un dato exacto 😅. Yo me muevo en todo lo que es belleza. Si quieres, te cuento qué servicios hay y vemos qué va contigo.`
        ]);
    }

    return elegir("fuera_tema", [
        `De eso no tengo información aquí${n()} 🙈. Mi mundo es la belleza y el salón de Yulisa: servicios, precios, horarios y citas. ¿Te cuento algo de eso?`,
        `Esa no la tengo clara por aquí${n()} 😅. Pero si hablamos de cabello, cejas, uñas o cuidado personal, ahí sí te ayudo muchísimo. ¿Qué te gustaría saber?`,
        `Mmm, de ese tema no tengo un detalle exacto 💗. Lo que sí manejo bien es todo lo del salón. ¿Quieres ver los servicios?`
    ]);
}

// Flujo de cita conversacional (solo diálogo, no toca otra API)
function pasoCita() {
    estado.ultimoTema = "cita";
    if (!estado.servicio) {
        estado.esperando = "servicio_cita";
        return elegir("cita_servicio", [
            `¡Con gusto${n()}! 💅 Primero cuéntame, ¿qué servicio te gustaría hacerte?`,
            `¡Chévere${n()}! Vamos armando tu cita ✨. ¿Qué te quieres hacer?`
        ]);
    }
    if (!estado.dia) {
        estado.esperando = "dia_cita";
        return elegir("cita_dia", [
            `Genial, ${estado.servicio.nombre} entonces 💗. ¿Qué día te queda cómodo? Atendemos de lunes a sábado.`,
            `Has elegido ${estado.servicio.nombre}. ¿Para qué día lo quieres?`
        ]);
    }
    if (!estado.hora) {
        estado.esperando = "hora_cita";
        return `Perfecto, ${estado.dia} entonces 🌸. ¿A qué hora te acomoda más? Atendemos de 9:00 a.m. a 8:00 p.m.`;
    }
    estado.esperando = "confirmar_cita";
    return (
        `Este es el resumen de tus preferencias:\n\n` +
        `• Servicio: ${estado.servicio.nombre} (${dinero(estado.servicio.precio)} · ${estado.servicio.duracion_minutos} min)\n` +
        `• Día: ${estado.dia}\n` +
        `• Hora: ${estado.hora}\n\n` +
        `Para comprobar ese horario, usa la sección de reservas. ¿Quieres cambiar algún dato del resumen?`
    );
}

function avanzarCitaConMensaje(mensaje) {
    const dia = extraerDia(mensaje);
    const hora = extraerHora(mensaje);
    if (dia === "domingo") {
        estado.dia = null;
        estado.esperando = "dia_cita";
        return "Los domingos descansamos 🙈. Atendemos de lunes a sábado, ¿qué día de la semana te queda bien?";
    }
    if (dia) estado.dia = dia;
    if (hora) {
        const num = hora.match(/^(\d{2}):/);
        if (num && (parseInt(num[1], 10) < 9 || parseInt(num[1], 10) >= 20)) {
            estado.hora = null;
            estado.esperando = "hora_cita";
            return "Nuestro horario es de 9:00 a.m. a 8:00 p.m. ⏰ ¿Me das otra hora dentro de ese horario?";
        }
        estado.hora = hora;
    }
    return pasoCita();
}

// Cerebro de Lia
async function responderLia(mensajeCliente) {
    const original = mensajeCliente.trim();
    const mensajeBase = normalizar(original);
    const mensaje = arreglarErrores(mensajeBase);
    estado.turnos++;
    historialChat.push({ remitente: "cliente", texto: mensaje });

    const pref = detectarPreferencia(mensaje);
    if (pref) estado.preferencia = pref;

    // 1. Nombre
    const nombreDetectado = detectarNombre(original) || nombreSuelto(original, mensajeBase);
    if (nombreDetectado) {
        estado.nombre = nombreDetectado;
        estado.ultimoTema = "presentacion";
        return elegir("nombre", [
            `¡Qué lindo nombre, ${estado.nombre}! 🌸 Encantada de conocerte. Cuéntame, ¿qué te gustaría hacerte hoy en el salón?`,
            `Mucho gusto, ${estado.nombre} 💗. Dime, ¿qué servicio tienes en mente o quieres que te muestre lo que tenemos?`,
            `¡Un placer, ${estado.nombre}! ✨ ¿En qué te puedo engreír hoy?`
        ]);
    }

    // 2. Insultos o frustración: se responde con calma
    if (RE.insulto.test(mensaje)) {
        return elegir("insulto", [
            "Disculpa si no te ayudé como esperabas 💗. Dime con calma qué buscas y lo vemos juntas.",
            "Perdona si te fallé en algo 🙏. Cuéntame otra vez qué necesitas y lo resolvemos ahorita."
        ]);
    }

    // 3. Mientras hay una cita en curso, se completa primero (salvo que cambie de tema)
    if (estado.esperando === "dia_cita" || estado.esperando === "hora_cita") {
        const cambia = RE.horario.test(mensaje) || RE.contacto.test(mensaje) || RE.pago.test(mensaje) || RE.ubicacion.test(mensaje);
        if (!cambia && (extraerDia(mensaje) || extraerHora(mensaje))) {
            return avanzarCitaConMensaje(mensaje);
        }
        if (RE.negar.test(mensaje)) {
            estado.esperando = null;
            return `Sin problema${n()} 💗. Cuando quieras retomamos tu cita, aquí estaré.`;
        }
    }

    // Si estaba confirmando la cita y quiere cambiar algo
    if (estado.esperando === "confirmar_cita" && /\b(cambiar|modificar|otra hora|otro dia|otro servicio)\b/.test(mensaje)) {
        if (/\b(hora|turno)\b/.test(mensaje)) {
            estado.hora = null;
            estado.esperando = "hora_cita";
            return `Claro${n()} 💗, ¿a qué hora prefieres pasarlo? Atendemos de 9:00 a.m. a 8:00 p.m.`;
        }
        if (/\b(dia|fecha)\b/.test(mensaje)) {
            estado.dia = null;
            estado.esperando = "dia_cita";
            return `Sin problema${n()} ✨, ¿para qué día te queda mejor? Atendemos de lunes a sábado.`;
        }
        estado.servicio = null;
        estado.esperando = "servicio_cita";
        return `¡Dale${n()}! ¿Qué servicio te gustaría elegir ahora?`;
    }

    // 4. Despedida, gracias, saludo, estado, identidad
    if (RE.despedida.test(mensaje)) {
        estado.ultimoTema = "despedida";
        return elegir("despedida", [
            `¡Hasta pronto${n(0.8)}! 💗 Gracias por escribirnos, te esperamos en el salón.`,
            `¡Cuídate mucho${n(0.8)}! 🌸 Cuando quieras engreírte o cambiar de look, aquí estaré.`,
            `Chau${n(0.8)} ✨ Fue un gusto atenderte. ¡Que tengas un lindo día!`
        ]);
    }

    if (RE.gracias.test(mensaje)) {
        return elegir("gracias", [
            `¡De nada${n()}! 💗 Para eso estoy. Si necesitas algo más, dime nomás.`,
            `¡Con mucho cariño${n()}! 🌸 ¿Hay algo más en lo que te pueda ayudar?`,
            `Un gusto ayudarte${n()} ✨. Cualquier otra consulta, aquí estoy.`
        ]);
    }

    if (RE.saludo.test(mensaje) && mensaje.split(" ").length <= 4) {
        estado.ultimoTema = "saludo";
        return elegir("saludo", [
            `¡Hola${n(0.8)}! 🌸 Qué gusto saludarte. ¿Qué te gustaría hacerte hoy en el salón?`,
            `¡Holaa${n(0.8)}! 💗 Cuéntame, ¿en qué te puedo ayudar?`,
            `¡Hola${n(0.8)}! ✨ ¿Buscas algún servicio en especial o quieres ver precios y horarios?`
        ]);
    }

    if (RE.estado.test(mensaje)) {
        return elegir("estado", [
            `¡Todo bien${n()}, gracias por preguntar! 💗 Lista para ayudarte a quedar regia. ¿Y tú, cómo vas?`,
            `¡Muy bien por aquí${n()}! 🌸 ¿Y tú cómo estás? Cuéntame en qué te puedo ayudar hoy.`
        ]);
    }

    if (RE.identidad.test(mensaje)) {
        return elegir("identidad", [
            "Soy Lia, la asistente virtual del salón de Yulisa aquí en Huánuco 💗. No soy una persona, pero te ayudo al toque con servicios, precios, horarios y a preparar tu solicitud. Si necesitas coordinar algo directo, el equipo del salón te atiende.",
            "Me llamo Lia y soy la asistente virtual de Yulisa 🌸. Te oriento con nuestros servicios y te ayudo a preparar tu solicitud. Puedes consultar disponibilidad en la sección de reservas."
        ]);
    }

    if (RE.risa.test(mensaje)) {
        return elegir("risa", [
            "Jajaja 😄 Qué bueno sacarte una sonrisa. ¿Te cuento qué servicios tenemos?",
            "¡Jeje! 💗 Me alegra verte de buen ánimo. ¿En qué te ayudo?"
        ]);
    }

    // 5. Información fija y políticas del salón
    if (RE.horario.test(mensaje)) {
        estado.ultimoTema = "horario";
        if (/\bdomingos?\b/.test(mensaje)) {
            return "Los domingos no atendemos 🙈. Estamos de lunes a sábado, de 9:00 a.m. a 8:00 p.m. ¿Te animas a separar un día de la semana?";
        }
        estado.esperando = "reservar_general";
        return elegir("horario", [
            `⏰ Atendemos de lunes a sábado, de 9:00 a.m. a 8:00 p.m.${n()} ¿Te gustaría separar una cita?`,
            `Estamos de lunes a sábado desde las 9:00 a.m. hasta las 8:00 p.m. 💗 ¿Vemos un día para ti?`
        ]);
    }

    if (RE.contacto.test(mensaje)) {
        estado.ultimoTema = "contacto";
        estado.esperando = "reservar_general";
        return elegir("contacto", [
            `📞 Claro${n()}, puedes comunicarte directo con el salón por su teléfono de atención o escribir al correo del salón. Si quieres, puedo ayudarte a preparar tu solicitud. ¿Te parece?`,
            `Con gusto${n()} 💗. Puedes llamar al teléfono de atención del salón o escribir al correo. Y si quieres ir adelantando tu cita, aquí mismo lo hacemos.`
        ]);
    }

    if (RE.ubicacion.test(mensaje)) {
        estado.ultimoTema = "ubicacion";
        return elegir("ubicacion", [
            "Somos el estudio de estética y belleza de Yulisa González, aquí en Huánuco 📍. Como no tengo la dirección exacta ni la referencia anotadas aquí, mejor confírmalas por el teléfono de atención del salón para que llegues directo sin dar vueltas. ¿Te ayudo con algún servicio mientras?",
            "Estamos aquí en Huánuco 📍. Para pasarte la dirección exacta y referencias sin equivocarme, te recomiendo confirmarla con el teléfono de atención del salón. ¿Qué te gustaría consultar ahora?"
        ]);
    }

    if (RE.pago.test(mensaje)) {
        estado.ultimoTema = "pago";
        return elegir("pago", [
            "Sobre si aceptan Yape, Plin, tarjeta o efectivo no tengo el detalle exacto aquí 🙈. Mejor confírmalo directo con el salón al coordinar tu cita para ir segura. ¿Te ayudo a ver servicios o precios?",
            "Ese dato prefiero no inventártelo 💗. Puedes consultar las formas de pago directo con el salón cuando confirmes tu cita, y mientras tanto te cuento cuánto cuesta cada servicio."
        ]);
    }

    if (RE.promo.test(mensaje)) {
        estado.ultimoTema = "promo";
        return elegir("promo", [
            "De promociones vigentes no tengo información actualizada ahorita 🙈. Consúltalo directo con el salón al coordinar. Mientras tanto, ¿te muestro los precios regulares de nuestros servicios?",
            "Por aquí no manejo las promos del día 💗. Pregúntalo directo en el salón, y si quieres te paso nuestros servicios con sus precios actuales."
        ]);
    }

    // 6. Estados de ánimo y ocasiones especiales
    if (RE.emocion.test(mensaje)) {
        estado.esperando = "ver_lista";
        estado.ultimoTema = "animo";
        return elegir("emocion", [
            `Ay${n()}, qué pena que andes así 💗. A veces darse un gusto y engreírse un rato ayuda un montón a despejarse. ¿Te cuento qué opciones tenemos en el salón?`,
            `Te entiendo${n()} 🌸. Date un respiro, te mereces un momento para ti. Si quieres, te muestro opciones del salón para relajarte y salir renovada.`
        ]);
    }

    if (RE.felicidad.test(mensaje)) {
        estado.esperando = "ver_lista";
        estado.ultimoTema = "evento";
        estado.preferencia = estado.preferencia || "evento";
        return elegir("felicidad", [
            `¡Qué emoción${n()}! 🎉💗 Para una fecha especial lo mejor es verlo con calma para que quedes regia. ¿Buscas peinado, maquillaje, uñas o todo junto?`,
            `¡Felicidades${n()}! ✨ Cuéntame qué día es o qué estilo tienes en mente y te oriento con los servicios para que brilles ese día.`
        ]);
    }

    // 7. Temas ajenos al rubro
    const ajeno = TEMAS_AJENOS.find((t) => t.re.test(mensaje));
    if (ajeno) {
        return respuestaFueraDeTema(ajeno.tema);
    }

    // 7b. Preguntas sobre lo que Lia sabe o puede hacer
    if (RE.noSabe.test(mensaje)) {
        estado.esperando = "ver_lista";
        return elegir("nosabe", [
            `Tienes razón${n()}, de ese tema no tengo un dato exacto 🙈. Lo mío es la belleza y el salón de Yulisa en Huánuco, ahí sí te ayudo con todo. ¿Probamos con algo del salón?`,
            `Jeje, de eso no, la verdad 😅. Soy la asistente del salón, así que mi fuerte son los servicios, precios, horarios y citas. ¿Qué te gustaría saber?`
        ]);
    }

    if (RE.alcance.test(mensaje)) {
        estado.esperando = "ver_lista";
        return elegir("alcance", [
            `Así es 💗. Soy la asistente virtual del salón de Yulisa en Huánuco, por eso me especializo en belleza: servicios, precios, horarios y citas. De otros temas no estoy enterada, pero de lo mío te cuento todo. ¿Qué quieres saber?`,
            `Mi especialidad es el salón de Yulisa 🌸. Te puedo orientar con servicios, precios, horarios y citas. De otras cosas no manejo información, pero me encanta ayudarte con lo de belleza. ¿Empezamos?`
        ]);
    }

    if (RE.ayuda.test(mensaje)) {
        estado.esperando = "ver_lista";
        return `Claro${n()} 💗. Te puedo ayudar con:\n\n• Ver los servicios y sus precios en soles\n• Orientarte según lo que buscas (cabello, uñas, rostro, evento o presupuesto)\n• Horarios de atención\n• Datos de contacto y armado de cita\n\n¿Qué te gustaría ver primero?`;
    }

    // 8. Desde aquí se usa la base de datos
    let servicios = [];
    try {
        servicios = await obtenerServiciosLia();
    } catch (error) {
        console.error("Error al consultar servicios:", error);
        return `¡Ay, disculpa${n(0.7)}! 💗 Tuve un pequeño problema para revisar la lista de servicios ahorita. Si quieres, te cuento los horarios o lo intentamos de nuevo en un ratito.`;
    }

    if (!servicios.length) {
        return orientacionSinDatoEnBD("el catálogo de servicios", []);
    }

    const encontrados = buscarServicios(mensaje, servicios);

    // 8a. Se está eligiendo servicio para la cita
    const preguntaPrecioODuracion = RE.precioGen.test(mensaje) || RE.duracion.test(mensaje);
    if (estado.esperando === "servicio_cita" && encontrados.length === 1 && !preguntaPrecioODuracion) {
        estado.servicio = encontrados[0];
        return pasoCita();
    }

    // 8b. Un servicio específico
    if (encontrados.length === 1) {
        const s = encontrados[0];
        estado.servicio = s;
        estado.ultimoTema = "servicio";

        if (RE.reserva.test(mensaje) || extraerDia(mensaje)) {
            return avanzarCitaConMensaje(mensaje);
        }

        estado.esperando = "reservar_servicio";
        const quiereSoloDuracion = RE.duracion.test(mensaje) && !RE.precioGen.test(mensaje);
        if (quiereSoloDuracion) {
            return `${s.nombre} toma alrededor de ${s.duracion_minutos} minutos ⏱️, y está en ${dinero(s.precio)}. ¿Te gustaría separar tu cita?`;
        }

        if (RE.dudaCuidado.test(mensaje)) {
            const tip = consejoPorServicio(s.nombre);
            return `${detalleServicio(s)} ${tip ? "" : "Sobre cuidados puntuales para tu tipo de cabello o piel, el salón te orienta directo al atenderte 💗."} ¿Te gustaría avanzar con una cita?`;
        }

        return `${detalleServicio(s)} ${elegir("cierre_servicio", [
            "¿Te gustaría que avancemos con tu reserva?",
            "¿Quieres que te ayude a separar tu cita?",
            "¿Lo agendamos para algún día?"
        ])}`;
    }

    // 8c. Varios servicios parecidos
    if (encontrados.length > 1) {
        estado.esperando = "servicio_cita";
        estado.ultimoTema = "opciones_servicio";
        return `Mira${n()}, relacionado con eso tenemos estas opciones 💗:\n\n${formatearLista(encontrados)}\n\n¿Cuál te llama más la atención o qué te gustaría lograr?`;
    }

    // 8d. Cita sin servicio específico
    if (RE.reserva.test(mensaje)) {
        const dia = extraerDia(mensaje);
        const hora = extraerHora(mensaje);
        if (dia === "domingo") return "Los domingos descansamos 🙈. Atendemos de lunes a sábado, ¿qué día te queda bien?";
        if (dia) estado.dia = dia;
        if (hora) estado.hora = hora;
        return pasoCita();
    }

    // 8e. Lista general o precios (con adaptación si pidió algo rápido o económico)
    if (RE.lista.test(mensaje) || RE.precioGen.test(mensaje) || estado.preferencia === "economico" || estado.preferencia === "rapido") {
        estado.esperando = "servicio_cita";
        estado.ultimoTema = "catalogo";
        const seleccion = (estado.preferencia === "economico" || estado.preferencia === "rapido")
            ? filtrarPorPreferencia(servicios, estado.preferencia)
            : servicios;
        const introPref = estado.preferencia === "economico"
            ? `Pensando en cuidar tu bolsillo${n()}, estas son opciones ordenadas desde las más económicas:`
            : estado.preferencia === "rapido"
                ? `Si estás con el tiempo justo${n()}, estas son opciones rápidas:`
                : `¡Claro que sí${n()}! Esto es lo que tenemos para engreírte:`;

        return `${introPref}\n\n${formatearLista(seleccion)}\n\n¿Hay alguno que te interese o quieres ver toda la lista? 💄`;
    }

    // 8f. Recomendaciones y tratamientos
    if (RE.tratamiento.test(mensaje)) {
        estado.esperando = "ver_lista";
        estado.ultimoTema = "recomendacion";
        return `¡Por supuesto${n()}! 🌸 Si me cuentas qué te quieres hacer o mejorar (cabello, uñas, rostro, un cambio de look o si tienes un evento), te oriento con lo que tenemos.\n\nPor ahora, mira algunas opciones:\n${formatearLista(servicios.slice(0, 4))}\n\n¿Qué te gustaría lograr?`;
    }

    // 8g. Pregunta por algo puntual que no aparece en la BD
    const EXCLUIR = new Set(["algo", "alguna", "algun", "nada", "tiempo", "hora", "horas", "dudas", "preguntas", "ayuda", "cita", "citas", "horario", "horarios", "promociones", "ofertas"]);
    const pideAlgo = mensaje.match(/\b(?:tienes|tienen|hacen|haces|ofreces|ofrecen|manejan|realizan|realizas|trabajan con)\s+(?:el |la |los |las |un |una |unos |unas |algun |alguna )?([a-z]{3,})/);
    if (pideAlgo && !STOP.has(pideAlgo[1]) && !EXCLUIR.has(pideAlgo[1])) {
        const palabra = palabraOriginal(original, pideAlgo[1]);
        estado.esperando = "servicio_cita";
        return orientacionSinDatoEnBD(palabra, servicios);
    }

    // 8h. Dudas de cuidado o funcionamiento sin servicio específico
    if (RE.dudaCuidado.test(mensaje)) {
        const base = estado.servicio || servicios[0];
        return `Para darte un detalle seguro sobre cuidados o si va bien con tu tipo de cabello o piel, lo ideal es que el salón lo vea al coordinar 💗. Por ejemplo, ${base.nombre} está en ${dinero(base.precio)} y dura unos ${base.duracion_minutos} minutos. ¿Quieres que veamos si te conviene o prefieres otra opción?`;
    }

    // 9. Respuestas cortas según lo que Lia estaba esperando
    if (RE.afirmar.test(mensaje)) {
        if (estado.esperando === "ver_lista") {
            estado.esperando = "servicio_cita";
            return `¡Genial! Mira lo que tenemos${n()}:\n\n${formatearLista(servicios)}\n\n¿Cuál te gustaría?`;
        }
        if (estado.esperando === "reservar_servicio" || estado.esperando === "reservar_general") {
            return pasoCita();
        }
        if (estado.esperando === "confirmar_cita" || (estado.servicio && estado.dia && estado.hora)) {
            estado.esperando = null;
            return `Ese es el resumen de tus preferencias. Para consultar disponibilidad y enviar una solicitud, continúa en la sección de reservas.`;
        }
        return `¡Chévere${n()}! 💗 Cuéntame, ¿qué te gustaría hacerte o quieres ver los precios?`;
    }

    if (RE.negar.test(mensaje)) {
        estado.esperando = null;
        return elegir("negar", [
            `Está bien${n()} 🌸. Si necesitas algo más o quieres ver otras opciones con calma, dime nomás.`,
            `Sin problema${n()} 💗. Aquí estaré para cuando quieras consultar algo más.`
        ]);
    }

    // 10. Si nada coincide, respuesta humana y vuelve al rubro
    if (mensaje.length > 40) {
        estado.fueraDeTema++;
        estado.esperando = "ver_lista";
        return elegir("largo", [
            `Gracias por contarme todo eso${n()} 💗. Soy asesora de belleza del salón de Yulisa aquí en Huánuco, así que de temas que no estén en el salón no manejo información, pero si buscas cambiar o cuidar tu imagen, ahí sí te oriento. ¿Te muestro los servicios?`,
            `Entiendo${n()} 🌸. Aunque de ese tema no tengo detalles aquí, lo mío es el cuidado y la belleza. Si me dices qué te gustaría mejorar de tu look, te ayudo a ver qué tenemos.`
        ]);
    }

    return respuestaGenericaNoEntiendo(original, mensaje);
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
        historialChat.push({ remitente: "asistente", texto: respuesta });
        mostrarMensajeLia(respuesta, "asistente");
    } catch {
        indicador.remove();
        mostrarMensajeLia("No pude responder ahora. Intenta enviar tu pregunta de nuevo.", "asistente");
    } finally {
        controles.forEach((control) => { control.disabled = false; });
        actualizarEnvioLia();
        if (!ventanaLia.hidden && document.activeElement === document.body) entradaLia.focus();
    }
}
