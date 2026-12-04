const express = require("express");
const { solicitud, registrar } = require("./logger");
const { elegirRegla } = require("./rutas");
const { reenviar } = require("./proxy");
const { resolverSesion } = require("./sesion");

const DESTINOS = {
    AUTH_URL: process.env.AUTH_URL || "http://auth-service:3001",
    CATALOG_URL: process.env.CATALOG_URL || "http://catalog-service:3002",
    CLIENTES_URL: process.env.CLIENTES_URL || "http://clientes-service:3004",
    AGENDA_URL: process.env.AGENDA_URL || "http://agenda-service:3003",
    LEGACY_URL: process.env.LEGACY_URL || "http://backend:3000"
};

const app = express();
app.disable("x-powered-by");
app.use(solicitud);

app.get("/health", (_req, res) => res.json({ ok: true, servicio: "gateway" }));

app.use((req, res, next) => {
    const regla = elegirRegla(req.path);
    if (!regla) {
        return res.status(404).json({ ok: false, mensaje: "Ruta no encontrada.", correlacion: req.correlacion });
    }
    const destino = DESTINOS[regla.destino];
    req.servicioDestino = regla.servicio;
    return resolverSesion(req, res, () => reenviar(destino)(req, res));
});

app.use((error, req, res, _next) => {
    registrar("error", "Error no controlado", { correlacion: req.correlacion, tipo: error.name });
    if (res.headersSent) return res.destroy();
    return res.status(500).json({ ok: false, mensaje: "Error interno del gateway.", correlacion: req.correlacion });
});

const PORT = Number(process.env.PORT) || 3000;

if (require.main === module) {
    const servidor = app.listen(PORT, process.env.HOST || "0.0.0.0", () => {
        registrar("info", "Gateway escuchando", { puerto: PORT });
    });
    const cerrar = () => servidor.close(() => process.exit(0));
    process.on("SIGTERM", cerrar);
    process.on("SIGINT", cerrar);
}

module.exports = app;
