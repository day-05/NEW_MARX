const http = require("node:http");
const https = require("node:https");
const { registrar } = require("./logger");

const TIMEOUT_MS = Number(process.env.PROXY_TIMEOUT_MS) || 15000;
const CABECERAS_HOP = new Set(["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade"]);
const CABECERAS_RESERVADAS = new Set([
    "host", "x-interno-token", "x-usuario-id", "x-usuario-rol", "x-trabajador-id", "x-real-ip", "x-forwarded-for", "forwarded"
]);

function depurarCabeceras(headers, reservadas = new Set()) {
    const hop = new Set([...CABECERAS_HOP, ...(headers.connection || "").split(",").map((valor) => valor.trim().toLowerCase())]);
    return Object.fromEntries(Object.entries(headers).filter(([nombre]) => !hop.has(nombre) && !reservadas.has(nombre)));
}

function cabeceras(req) {
    const salida = depurarCabeceras(req.headers, CABECERAS_RESERVADAS);
    const token = process.env.INTERNAL_TOKEN;
    salida["x-correlation-id"] = req.correlacion;
    if (token) salida["x-interno-token"] = token;
    if (token && req.contextoUsuario) {
        salida["x-usuario-id"] = String(req.contextoUsuario.id_usuario);
        salida["x-usuario-rol"] = String(req.contextoUsuario.id_rol);
        if (req.contextoUsuario.id_trabajador) salida["x-trabajador-id"] = String(req.contextoUsuario.id_trabajador);
    }
    return salida;
}

function reenviar(destino) {
    const origen = new URL(destino);
    return (req, res) => {
        const url = new URL(req.originalUrl, origen);
        if (!req.originalUrl.startsWith("/") || url.origin !== origen.origin) {
            return res.status(400).json({ ok: false, mensaje: "Ruta de destino no válida.", correlacion: req.correlacion });
        }
        const transporte = url.protocol === "https:" ? https : http;
        const peticion = transporte.request(url, { method: req.method, headers: cabeceras(req) }, (respuesta) => {
            res.writeHead(respuesta.statusCode, depurarCabeceras(respuesta.headers));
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
        res.on("close", () => { if (!res.writableFinished) peticion.destroy(); });
        req.pipe(peticion);
    };
}

module.exports = { reenviar, cabeceras };
