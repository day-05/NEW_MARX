const express = require("express");
const { citasDelCliente } = require("../repositories/citas.repository");
const { modificarAgenda } = require("../controllers/citas.controller");
const { clienteDePortal } = require("../utils/auth");
const auditoria = require("../repositories/auditoria-citas.repository");

const router = express.Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    req.clientePortal = clienteDePortal(req);
    if (!req.clientePortal) return res.status(401).json({ ok: false, mensaje: "Verifica el contacto para continuar." });
    return next();
});

router.get("/", async (req, res) => {
    const datos = await citasDelCliente(req.clientePortal);
    await auditoria.registrar(null, { operacion: "consulta_citas", actor: req.clientePortal, tipo: "cliente", origen: "portal", resultado: "autorizado" });
    return res.json({ ok: true, datos });
});
router.patch("/:id", modificarAgenda);

router.use((error, req, res, next) => {
    console.error("Agenda de clientes:", error.code || error.name);
    return res.status(503).json({ ok: false, mensaje: "El acceso a tus citas está temporalmente indisponible." });
});

module.exports = router;
