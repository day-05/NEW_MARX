const pagosRepository = require("../repositories/pagos.repository");
async function registrarPago(req, res) {
    try {
        // Imprimir en consola para depuración
        console.log("--- DATOS RECIBIDOS ---");
        console.log("BODY:", req.body);
        console.log("FILE:", req.file);
        const { id_cita, metodo_pago, monto } = req.body;
        // =========================
        // VALIDACIONES
        // =========================
        if (!id_cita) {
            return res.status(400).json({
                ok: false,
                mensaje: "El id de la cita es obligatorio."
            });
        }
        if (!metodo_pago) {
            return res.status(400).json({
                ok: false,
                mensaje: "El método de pago es obligatorio."
            });
        }
        if (
            monto === undefined ||
            monto === null ||
            Number(monto) <= 0
        ) {
            return res.status(400).json({
                ok: false,
                mensaje: "El monto debe ser mayor que cero."
            });
        }
        // =========================
        // REGISTRAR PAGO
        // =========================
        const pago = await pagosRepository.registrarPago({
            id_cita: Number(id_cita),
            metodo_pago: metodo_pago.trim().toUpperCase(),
            monto: Number(monto),
            voucher_url: req.file
                ? `/uploads/vouchers/${req.file.filename}`
                : null
        });
        res.status(201).json({
            ok: true,
            mensaje: "Pago registrado correctamente. Pendiente de validación.",
            datos: pago
        });
    } catch (error) {
        console.error("Error registrando pago:", error);
        res.status(500).json({
            ok: false,
            mensaje: "Error interno al registrar el pago."
        });
    }
}
async function obtenerPagosPendientes(req, res) {
    try {
        const pagos =
            await pagosRepository
                .obtenerPagosPendientes();
        res.json({
            ok: true,
            datos:
                pagos
        });
    } catch (error) {
        console.error(
            "Error obteniendo pagos pendientes:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "No se pudieron obtener los pagos pendientes."
        });
    }
}
async function aprobarPago(req, res) {
    try {
        const idPago =
            Number(req.params.id);
        if (!idPago) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "El ID del pago no es válido."
            });
        }
        /*
         * TEMPORALMENTE utilizaremos el usuario 1.
         *
         * Más adelante este valor vendrá
         * del usuario autenticado.
         */
        const usuarioValidador = req.usuario.id_usuario;
        const pago =
            await pagosRepository.aprobarPago(
                idPago,
                usuarioValidador
            );
        if (!pago) {
            return res.status(404).json({
                ok: false,
                mensaje:
                    "No se encontró el pago."
            });
        }
        res.json({
            ok: true,
            mensaje:
                "Pago aprobado correctamente.",
            datos:
                pago
        });
    } catch (error) {
        console.error(
            "Error aprobando pago:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "No se pudo aprobar el pago."
        });
    }
}
async function rechazarPago(req, res) {
    try {
        const idPago =
            Number(req.params.id);
        const {
            observacion
        } = req.body;
        if (!idPago) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "El ID del pago no es válido."
            });
        }
        if (
            !observacion ||
            !observacion.trim()
        ) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "Debe indicar el motivo del rechazo."
            });
        }
        /*
         * TEMPORALMENTE utilizaremos
         * el usuario 1.
         *
         * Después vendrá del login.
         */
        const usuarioValidador = req.usuario.id_usuario;
        const pago =
            await pagosRepository.rechazarPago(
                idPago,
                usuarioValidador,
                observacion.trim()
            );
        if (!pago) {
            return res.status(404).json({
                ok: false,
                mensaje:
                    "No se encontró el pago."
            });
        }
        res.json({
            ok: true,
            mensaje:
                "Pago rechazado correctamente.",
            datos:
                pago
        });
    } catch (error) {
        console.error(
            "Error rechazando pago:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "No se pudo rechazar el pago."
        });
    }
}
// Agregar este método en pagos.controller.js
async function cancelarDeudaDirecta(req, res) {
    try {
        const { id_cita, monto, metodo_pago } = req.body;

        if (!id_cita || !monto || Number(monto) <= 0) {
            return res.status(400).json({
                ok: false,
                mensaje: "El ID de la cita y un monto válido son requeridos."
            });
        }

        const usuarioValidador = req.usuario.id_usuario;

        const pago = await pagosRepository.registrarPagoAprobadoDirecto({
            id_cita: Number(id_cita),
            monto: Number(monto),
            metodo_pago: (metodo_pago || 'EFECTIVO').toUpperCase(),
            usuario_validador: usuarioValidador
        });

        res.json({
            ok: true,
            mensaje: "Deuda cancelada exitosamente.",
            datos: pago
        });
    } catch (error) {
        console.error("Error al cancelar deuda directa:", error);
        res.status(500).json({
            ok: false,
            mensaje: "No se pudo procesar la cancelación de la deuda."
        });
    }
}
module.exports = {
    registrarPago,
    obtenerPagosPendientes,
    aprobarPago,
    rechazarPago,
    cancelarDeudaDirecta
};