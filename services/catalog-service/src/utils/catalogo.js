const RUTA_FOTO = /^\/uploads\/productos\/[\p{L}\p{N}_. -]+\.(?:jpe?g|png|webp|avif|gif)$/iu;

function fotoPublica(ruta) {
    if (typeof ruta !== "string") return null;
    try {
        // Solo se publica la ruta relativa; el navegador la resuelve contra el mismo origen.
        const archivo = decodeURIComponent(new URL(ruta, "http://interno").pathname);
        return RUTA_FOTO.test(archivo) ? archivo : null;
    } catch {
        return null;
    }
}

function lineasValidas(lineas) {
    return Array.isArray(lineas) && lineas.length > 0 && lineas.length <= 30 &&
        lineas.every((p) => Number.isInteger(p?.id_producto) && p.id_producto > 0 && p.id_producto <= 2147483647 &&
            Number.isInteger(p.cantidad) && p.cantidad >= 1 && p.cantidad <= 99) &&
        new Set(lineas.map((p) => p.id_producto)).size === lineas.length;
}

module.exports = { fotoPublica, lineasValidas };
