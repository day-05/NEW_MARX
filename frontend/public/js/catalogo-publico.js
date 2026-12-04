// Prefijo relativo: el frontend se sirve desde el mismo origen que la API.
const ORIGEN_API_PUBLICA = "";

function fotoCatalogo(registro, tipo) {
    const ruta = registro.imagen_url ?? registro.imagen;
    if (typeof ruta === "string" && ruta.trim()) {
        try {
            const url = new URL(ruta.trim(), window.location.href);
            const archivo = decodeURIComponent(url.pathname);
            const directorio = "/uploads/" + tipo + "/";
            if (url.origin === window.location.origin && archivo.startsWith(directorio) &&
                /^[\p{L}\p{N}_. -]+\.(?:jpe?g|png|webp|avif|gif)$/iu.test(archivo.slice(directorio.length))) {
                return { src: url.href, referencia: false };
            }
        } catch {
            // Las rutas no válidas se tratan como fotografías sin asignar.
        }
    }
    if (tipo === "servicios") {
        const referencia = fotoReferencia(registro);
        if (referencia) return { src: referencia, referencia: true };
    }
    return null;
}

function fotoReferencia(servicio) {
    const nombre = normalizarCatalogo(servicio.nombre);
    if (/\balisad[oa]s?\b/.test(nombre)) return "assets/tratamientos/cabello-despues.webp";
    if (/\b(?:diseno|modelado|perfilado)\b.*\bcejas\b/.test(nombre)) return "assets/tratamientos/cejas-despues-1.webp";
    if (/\bmanicure\b/.test(nombre)) return "assets/salon/estacion-unas.webp";
    return null;
}

function normalizarCatalogo(texto) {
    return String(texto ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function valorCatalogo(valor) {
    if (valor == null || (typeof valor === "string" && !valor.trim())) return null;
    const importe = Number(valor);
    return Number.isFinite(importe) && importe >= 0 ? importe : null;
}

function precioServicio(servicio) {
    const formato = (valor) => "S/ " + Number(valor).toFixed(2);
    if (servicio.modalidad_precio === "DESDE" && valorCatalogo(servicio.precio_desde) !== null) {
        return valorCatalogo(servicio.precio_hasta) !== null
            ? `${formato(servicio.precio_desde)} – ${formato(servicio.precio_hasta)} (referencial)`
            : "Desde " + formato(servicio.precio_desde);
    }
    return valorCatalogo(servicio.precio) === null ? "Previa cotización" : formato(servicio.precio);
}
