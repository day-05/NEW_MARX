const express = require("express");
const usuariosController = require("../controllers/usuarios.controller");
const { verificarAutenticacion, verificarRol } = require("../middlewares/auth.middleware");

const router = express.Router();

router.post("/login", usuariosController.login);

router.get("/perfil", verificarAutenticacion, (req, res) => {
    res.json({ ok: true, mensaje: "Acceso autorizado", usuario: req.usuario });
});

router.get("/", verificarAutenticacion, verificarRol(1), usuariosController.obtenerUsuarios);
router.get("/email/:email", verificarAutenticacion, verificarRol(1), usuariosController.obtenerUsuarioPorEmail);
router.get("/solo-admin", verificarAutenticacion, verificarRol(1), (req, res) => {
    res.json({ ok: true, mensaje: "Bienvenido Administrador", usuario: req.usuario });
});
router.get("/admin-trabajador", verificarAutenticacion, verificarRol(1, 2), (req, res) => {
    res.json({ ok: true, mensaje: "Acceso permitido a Administrador o Trabajador", usuario: req.usuario });
});
router.get("/:id", verificarAutenticacion, verificarRol(1), usuariosController.obtenerUsuarioPorId);

module.exports = router;
