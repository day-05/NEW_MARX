const express = require("express");
const { emitir, canjear, normalizarContacto } = require("../repositories/cliente-accesos.repository");
const { verificarAutenticacion, verificarRol } = require("../middlewares/auth.middleware");
const { firmarPortalCliente } = require("../utils/auth");

const router = express.Router();
router.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

router.post("/codigos", verificarAutenticacion, verificarRol(1), async (req, res) => {
    const { id_cliente, verificacion_presencial } = req.body || {};
    if (!Number.isInteger(id_cliente) || id_cliente < 1 || id_cliente > 2147483647 || verificacion_presencial !== true) {
        return res.status(400).json({ ok: false, mensaje: "Se requiere una clienta y la verificación presencial previa." });
    }
    const codigo = await emitir(id_cliente, req.usuario.id_usuario);
    if (!codigo) return res.status(404).json({ ok: false, mensaje: "Cliente o contacto registrado no disponible." });
    return res.status(201).json({ ok: true, codigo, vence_en_minutos: 10 });
});

router.post("/sesion", async (req, res) => {
    const { contacto, codigo } = req.body || {};
    const id = await canjear(codigo, normalizarContacto(contacto));
    if (!id) return res.status(401).json({ ok: false, mensaje: "No se pudo verificar el contacto y el código." });
    return res.json({ ok: true, token: firmarPortalCliente(id), vence_en_minutos: 15 });
});

router.use((error, req, res, next) => {
    console.error("Portal de clientes:", error.code || error.name);
    res.status(503).json({ ok: false, mensaje: "El acceso a tus citas está temporalmente indisponible." });
});

module.exports = router;
