const express = require("express");
const usuarios = require("../repositories/usuarios.repository");
const { verificarToken } = require("../utils/auth");

const router = express.Router();

// Contrato interno: el gateway resuelve la sesión una vez y reutiliza el resultado.
router.post("/sesion", async (req, res) => {
    const esperado = process.env.INTERNAL_TOKEN || "";
    if (esperado && req.get("X-Interno-Token") !== esperado) {
        return res.status(401).json({ ok: false });
    }
    try {
        const datos = verificarToken(String(req.body?.token || ""));
        const cuenta = await usuarios.obtenerUsuarioPorId(datos.id_usuario);
        if (!cuenta?.estado || cuenta.id_rol !== datos.id_rol ||
            (cuenta.id_rol === 2 && (!cuenta.id_trabajador || !cuenta.estado_trabajador))) {
            return res.status(401).json({ ok: false });
        }
        return res.json({
            ok: true,
            usuario: { id_usuario: cuenta.id_usuario, id_rol: cuenta.id_rol, id_trabajador: cuenta.id_trabajador }
        });
    } catch {
        return res.status(401).json({ ok: false });
    }
});

module.exports = router;
