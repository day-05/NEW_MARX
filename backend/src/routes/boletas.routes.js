const express = require("express");

const boletasController =
    require("../controllers/boletas.controller");

const {
    verificarAutenticacion,
    verificarRol
} = require("../middlewares/auth.middleware");

const router = express.Router();


router.get(
    "/",
    verificarAutenticacion,
    verificarRol(1, 2),
    boletasController.obtenerBoletas
);


router.get(
    "/cita/:idCita",
    verificarAutenticacion,
    verificarRol(1, 2),
    boletasController.obtenerBoletaPorCita
);


router.get(
    "/:id",
    verificarAutenticacion,
    verificarRol(1, 2),
    boletasController.obtenerBoletaPorId
);


router.post(
    "/",
    verificarAutenticacion,
    verificarRol(1, 2),
    boletasController.crearBoleta
);


module.exports = router;