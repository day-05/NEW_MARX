const express = require("express");
const boletas = require("../controllers/boletas.controller");
const { verificarAutenticacion, verificarRol, verificarCita } = require("../middlewares/auth.middleware");
const router = express.Router();

router.use(verificarAutenticacion, verificarRol(1, 2));
router.get("/", boletas.obtenerBoletas);
router.get("/cita/:idCita", verificarCita((req) => req.params.idCita), boletas.obtenerBoletaPorCita);
router.get("/:id", verificarCita((req) => req.params.id, { boleta: true }), boletas.obtenerBoletaPorId);
router.post("/", verificarCita((req) => req.body?.id_cita, { estados: ["ATENDIDA"] }), boletas.crearBoleta);

module.exports = router;
