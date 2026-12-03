const express = require("express");
const pagos = require("../controllers/pagos.controller");
const upload = require("../middlewares/uploadVoucher");
const { verificarAutenticacion, verificarRol, verificarCita } = require("../middlewares/auth.middleware");
const router = express.Router();
const admin = [verificarAutenticacion, verificarRol(1)];

router.post("/", upload.single("voucher"), pagos.registrarPago);
router.post("/cancelar-deuda", verificarAutenticacion, verificarRol(1, 2), verificarCita((req) => req.body?.id_cita, { estados: ["ATENDIDA"] }), pagos.cancelarDeudaDirecta);
router.get("/pendientes", admin, pagos.obtenerPagosPendientes);
router.put("/:id/aprobar", admin, pagos.aprobarPago);
router.put("/:id/rechazar", admin, pagos.rechazarPago);

module.exports = router;
