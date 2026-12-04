const { randomUUID } = require("node:crypto");

function registrar(nivel, mensaje, datos = {}) {
    const linea = {
        fecha: new Date().toISOString(),
        nivel,
        servicio: process.env.SERVICE_NAME || "gateway",
        mensaje,
        ...datos
    };
    (nivel === "error" ? process.stderr : process.stdout).write(JSON.stringify(linea) + "\n");
}

function solicitud(req, res, next) {
    const inicio = process.hrtime.bigint();
    req.correlacion = randomUUID();
    res.set("X-Correlation-Id", req.correlacion);
    res.on("finish", () => {
        const ms = Number(process.hrtime.bigint() - inicio) / 1e6;
        registrar("info", "solicitud", {
            correlacion: req.correlacion,
            metodo: req.method,
            ruta: req.path.replace(/(\/clientes\/dni|\/usuarios\/email)\/[^/]+/g, "$1/:identificador"),
            estado: res.statusCode,
            ms: Math.round(ms)
        });
    });
    next();
}

module.exports = { registrar, solicitud };
