const express = require("express");
const jwt = require("jsonwebtoken");
const { verificarAutenticacion, verificarRol } = require("../middlewares/auth.middleware");
const { clienteDePortal } = require("../utils/auth");
const auditoria = require("../repositories/auditoria-citas.repository");

const router = express.Router();
const admin = [verificarAutenticacion, verificarRol(1)];
const sesionValida = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const puente = (ruta, laboratorio = false) => async (req, res) => {
    res.set("Cache-Control", "no-store");
    const payload = req.method === "POST" ? req.body : null;
    if (req.method === "POST" && (
        typeof payload?.mensaje !== "string" || !payload.mensaje.trim() || payload.mensaje.length > 400 ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(payload.mensaje) ||
        typeof payload.sesion !== "string" || !sesionValida.test(payload.sesion) ||
        Object.keys(payload).some(campo => !["mensaje", "sesion"].includes(campo))
    )) {
        return res.status(400).json({ ok: false, mensaje: "Envía un mensaje de 1 a 400 caracteres y una sesión válida." });
    }
    try {
        const servicio = process.env.LIA_URL || "http://127.0.0.1:8001";
        const cliente = !laboratorio && payload ? clienteDePortal(req) : null;
        const headers = { "Content-Type": "application/json" };
        if (ruta !== "/health") {
            const token = jwt.sign({ scope: `${req.method}:${ruta}` }, process.env.LIA_INTERNAL_TOKEN, {
                algorithm: "HS256", expiresIn: 30, issuer: "yulisaspa-express", audience: "yulisaspa-lia"
            });
            headers.Authorization = `Bearer ${token}`;
        }
        const respuesta = await fetch(new URL(ruta, servicio), {
            method: req.method,
            headers,
            body: payload ? JSON.stringify({ mensaje: payload.mensaje.trim(), sesion: payload.sesion,
                cliente_verificado: Boolean(cliente) }) : undefined,
            redirect: "error",
            // Menor que el timeout del gateway: una caída de LÍA responde 503, no deja la petición colgada.
            signal: AbortSignal.timeout(Number(process.env.LIA_TIMEOUT_MS) || 5000)
        });
        if (!respuesta.ok) throw new Error("Motor no disponible");
        const datos = await respuesta.json();
        if (cliente && datos.enlace?.ruta === "mis-citas.html") await auditoria.registrar(null,
            { operacion: "acceso_citas", actor: cliente, tipo: "cliente", origen: "lia", resultado: "autorizado" });
        return res.json(datos);
    } catch {
        return res.status(503).json({ ok: false, mensaje: "LÍA está temporalmente fuera de servicio." });
    }
};

router.get("/health", puente("/health"));
router.post("/chat", puente("/chat"));
router.get("/lab/evaluacion", admin, puente("/lab/evaluacion", true));
router.post("/lab/chat", admin, puente("/lab/chat", true));

module.exports = router;
