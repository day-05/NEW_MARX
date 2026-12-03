const express = require("express");

const trabajadoresController =
    require("../controllers/trabajadores.controller");

const {
    verificarAutenticacion,
    verificarRol
} = require("../middlewares/auth.middleware");


const router = express.Router();


/*
====================================================
TODAS ESTAS RUTAS SON SOLO PARA ADMINISTRADOR
====================================================
*/


// Obtener todos
router.get(
    "/",
    verificarAutenticacion,
    verificarRol(1),
    trabajadoresController.obtenerTrabajadores
);


// Obtener uno
router.get(
    "/:id",
    verificarAutenticacion,
    verificarRol(1),
    trabajadoresController.obtenerTrabajadorPorId
);


// Crear trabajador
router.post(
    "/",
    verificarAutenticacion,
    verificarRol(1),
    trabajadoresController.crearTrabajador
);


// Editar trabajador
router.put(
    "/:id",
    verificarAutenticacion,
    verificarRol(1),
    trabajadoresController.actualizarTrabajador
);


// Conceder acceso
router.put(
    "/:id/conceder-acceso",
    verificarAutenticacion,
    verificarRol(1),
    trabajadoresController.concederAcceso
);


// Denegar acceso
router.put(
    "/:id/denegar-acceso",
    verificarAutenticacion,
    verificarRol(1),
    trabajadoresController.denegarAcceso
);


module.exports = router;