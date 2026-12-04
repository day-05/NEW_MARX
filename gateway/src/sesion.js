const { registrar } = require("./logger");

// El gateway resuelve la sesión con auth-service y la propaga como cabeceras internas.
async function resolverSesion(req, _res, next) {
    const encabezado = req.get("Authorization") || "";
    const coincidencia = /^Bearer (\S+)$/i.exec(encabezado);
    if (!coincidencia) return next();

    try {
        const respuesta = await fetch(new URL("/internal/sesion", process.env.AUTH_URL || "http://auth-service:3001"), {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Interno-Token": process.env.INTERNAL_TOKEN || ""
            },
            body: JSON.stringify({ token: coincidencia[1] }),
            signal: AbortSignal.timeout(3000)
        });
        if (respuesta.ok) {
            const datos = await respuesta.json();
            if (datos?.usuario) req.contextoUsuario = datos.usuario;
        }
    } catch (error) {
        // Sin sesión resuelta los endpoints protegidos rechazan; los públicos siguen disponibles.
        registrar("error", "No se pudo resolver la sesión", {
            correlacion: req.correlacion,
            codigo: error.name
        });
    }
    return next();
}

module.exports = { resolverSesion };
