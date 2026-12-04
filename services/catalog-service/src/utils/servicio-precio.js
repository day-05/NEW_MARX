const texto = (valor) => typeof valor === "string" ? valor.trim() : "";

function importe(valor) {
    if ((typeof valor !== "string" && typeof valor !== "number") ||
        !/^\d{1,8}(?:\.\d{1,2})?$/.test(String(valor))) return null;
    return Number(valor);
}

function validarServicio(entrada = {}) {
    const nombre = texto(entrada?.nombre);
    const descripcion = texto(entrada?.descripcion);
    const imagen = texto(entrada?.imagen_url);
    const categoria = texto(entrada?.categoria);
    const duracion = Number(entrada?.duracion_minutos);
    const modo = entrada?.modalidad_precio ?? "FIJO";
    if (!nombre || nombre.length > 150 || descripcion.length > 500 || imagen.length > 500 || categoria.length > 80 ||
        !Number.isInteger(duracion) || duracion < 1 || duracion >= 1440 ||
        !["FIJO", "DESDE", "COTIZACION"].includes(modo)) {
        return { error: "Revisa el nombre, la duración y la modalidad del servicio." };
    }
    const fijo = modo === "FIJO" ? importe(entrada.precio) : null;
    const desde = modo === "DESDE" ? importe(entrada.precio_desde) : null;
    const tieneTope = modo === "DESDE" && entrada.precio_hasta != null && entrada.precio_hasta !== "";
    const hasta = tieneTope ? importe(entrada.precio_hasta) : null;
    if ((modo === "FIJO" && fijo === null) || (modo === "DESDE" && (!desde || (tieneTope && (hasta === null || hasta < desde))))) {
        return { error: "Indica un precio válido o un intervalo coherente." };
    }
    return { datos: {
        nombre, descripcion: descripcion || null, imagen_url: imagen || null, duracion_minutos: duracion,
        modalidad_precio: modo, precio: fijo, precio_desde: desde, precio_hasta: hasta, categoria: categoria || null
    } };
}

module.exports = { validarServicio };
