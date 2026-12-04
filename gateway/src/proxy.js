const http = require("node:http");
const https = require("node:https");
const { registrar } = require("./logger");

const TIMEOUT_MS = Number(process.env.PROXY_TIMEOUT_MS) || 15000;
const TOKEN_INTERNO = process.env.INTERNAL_TOKEN || "";

function cabeceras(req) {
    const salida = { ...req.headers };
    delete salida.host;
    salida["x-correlation-id"] = req.correlacion;
    if (TOKEN_INTERNO) salida["x-interno-token"] = TOKEN_INTERNO;
    if (req.contextoUsuario) {
        salida["x-usuario-id"] = String(req.contextoUsuario.id_usuario);
        salida["x-usuario-rol"] = String(req.contextoUsuario.id_rol);
        if (req.contextoUsuario.id_trabajador) salida["x-trabajador-id"] = String(req.contextoUsuario.id_trabajador);
    }
    return salida;
}

function reenviar(destino) {
    return (req, res) => {
        const url = new URL(req.originalUrl, destino);
        const transporte = url.protocol === "https:" ? https : http;
        const peticion = transporte.request(url, { method: req.method, headers: cabeceras(req) }, (respuesta) => {
            const salida = { ...respuesta.headers };
            delete salida.connection;
            delete salida["keep-alive"];
            delete salida["transfer-encoding"];
            res.writeHead(respuesta.statusCode, salida);
            respuesta.pipe(res);
        });

        peticion.setTimeout(TIMEOUT_MS, () => {
            peticion.destroy(Object.assign(new Error("Tiempo de espera agotado"), { codigo: "ETIMEDOUT" }));
        });
        peticion.on("error", (error) => {
            const vencido = error.codigo === "ETIMEDOUT";
            registrar("error", vencido ? "Servicio sin responder" : "Fallo de comunicación interna", {
                correlacion: req.correlacion,
                destino: url.origin,
                codigo: error.codigo || error.code || error.name
            });
            if (res.headersSent) return res.destroy();
            return res.status(vencido ? 504 : 502).json({
                ok: false,
                mensaje: vencido
                    ? "El servicio tardó demasiado en responder."
                    : "El servicio no está disponible en este momento.",
                correlacion: req.correlacion
            });
        });
        req.pipe(peticion);
    };
}

module.exports = { reenviar };
