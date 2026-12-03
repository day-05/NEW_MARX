const express = require("express");
const pagosController = require("../controllers/pagos.controller");
const router = express.Router();
const upload = require("../middlewares/uploadVoucher");

// Registrar pago normal (con comprobante/voucher)
router.post(
    "/",
    upload.single("voucher"),
    pagosController.registrarPago
);

// Registrar pago directo/cancelar deuda de boleta (sin voucher)
router.post(
    "/cancelar-deuda",
    pagosController.cancelarDeudaDirecta
);

// Obtener lista de pagos pendientes de validación
router.get(
    "/pendientes",
    pagosController.obtenerPagosPendientes
);

// Aprobar pago pendiente
router.put(
    "/:id/aprobar",
    pagosController.aprobarPago
);

// Rechazar pago pendiente
router.put(
    "/:id/rechazar",
    pagosController.rechazarPago
);

module.exports = router;