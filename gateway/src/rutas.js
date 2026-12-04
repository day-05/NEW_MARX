// Tabla de enrutamiento por dominio. El orden importa: las excepciones van antes del prefijo general.
const REGLAS = [
    { servicio: "agenda", destino: "AGENDA_URL", patron: /^\/api\/(?:citas|portal-cliente\/citas)(?:\/|$)/i },
    { servicio: "clientes", destino: "CLIENTES_URL", patron: /^\/api\/(?:clientes(?:\/|$)|portal-cliente\/(?:codigos|sesion)(?:\/|$))/i },
    { servicio: "backend", destino: "LEGACY_URL", patron: /^\/api\/productos\/consumo(?:\/|$)/ },
    { servicio: "auth", destino: "AUTH_URL", patron: /^\/api\/(?:usuarios|trabajadores)(?:\/|$)/ },
    { servicio: "catalog", destino: "CATALOG_URL", patron: /^\/api\/(?:servicios|productos)(?:\/|$)/ },
    { servicio: "catalog", destino: "CATALOG_URL", patron: /^\/api\/tienda\/(?:productos|recomendaciones|cotizacion)(?:\/|$)/ },
    { servicio: "backend", destino: "LEGACY_URL", patron: /^\/(?:api|uploads)(?:\/|$)/ }
];

function elegirRegla(ruta) {
    return REGLAS.find((regla) => regla.patron.test(ruta)) || null;
}

module.exports = { REGLAS, elegirRegla };
