const express = require("express");
const usuariosController = require("../controllers/usuarios.controller");
const {
    verificarAutenticacion,
    verificarRol
} = require("../middlewares/auth.middleware");

const router = express.Router();

// ======================================================
// LOGIN
// ======================================================
router.post("/login", usuariosController.login);
// ======================================================
// PERFIL DEL USUARIO AUTENTICADO
// ======================================================
router.get("/perfil", verificarAutenticacion, (req, res) => {

    res.json({
        ok: true,
        mensaje: "Acceso autorizado",
        usuario: req.usuario
    });

});

// ======================================================
// OBTENER TODOS LOS USUARIOS
// ======================================================
router.get("/", verificarAutenticacion, verificarRol(1), usuariosController.obtenerUsuarios);

// ======================================================
// BUSCAR USUARIO POR EMAIL
// ======================================================
router.get("/email/:email", verificarAutenticacion, verificarRol(1), usuariosController.obtenerUsuarioPorEmail);
// ======================================================
// SOLO ADMINISTRADOR
// ======================================================
router.get(
    "/solo-admin",
    verificarAutenticacion,
    verificarRol(1),
    (req, res) => {

        res.json({
            ok: true,
            mensaje: "Bienvenido Administrador 👑",
            usuario: req.usuario
        });

    }
);


// ======================================================
// ADMINISTRADOR Y TRABAJADOR
// ======================================================
router.get(
    "/admin-trabajador",
    verificarAutenticacion,
    verificarRol(1, 2),
    (req, res) => {

        res.json({
            ok: true,
            mensaje: "Acceso permitido a Administrador o Trabajador",
            usuario: req.usuario
        });

    }
);

// ======================================================
// OBTENER USUARIO POR ID
// ======================================================
router.get("/:id", verificarAutenticacion, verificarRol(1), usuariosController.obtenerUsuarioPorId);

module.exports = router;