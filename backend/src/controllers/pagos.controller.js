const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const pagosRepository = require("../repositories/pagos.repository");
const { comprobarReserva } = require("../utils/auth");
const carpetaVouchers = path.join(require("../config/archivos").uploads, "vouchers");

async function registrarPago(req, res) {
    const { id_cita, metodo_pago, monto } = req.body || {};
    const cita = Number(id_cita);
    const metodo = typeof metodo_pago === "string" ? metodo_pago.trim().toUpperCase() : "";
    if (!Number.isInteger(cita) || cita <= 0 || cita > 2147483647 || !metodo || metodo.length > 30 ||
        !/^\d{1,8}(?:\.\d{1,2})?$/.test(String(monto)) || Number(monto) <= 0) {
        return res.status(400).json({ ok: false, mensaje: "Indica la cita, el método y un monto válido." });
    }
    if (metodo === "YAPE" && !req.file) {
        return res.status(400).json({ ok: false, mensaje: "Adjunta el comprobante del adelanto." });
    }
    if (!comprobarReserva(req, "adelanto-cita", cita)) {
        return res.status(403).json({ ok: false, mensaje: "La autorización del adelanto venció o corresponde a otra cita." });
    }
    let destino, guardado = false;
    try {
        let voucher_url = null;
        if (req.file) {
            const nombre = randomUUID() + "." + req.file.extension;
            await fs.mkdir(carpetaVouchers, { recursive: true });
            await fs.writeFile(path.join(carpetaVouchers, nombre), req.file.buffer, { flag: "wx" });
            destino = path.join(carpetaVouchers, nombre);
            voucher_url = "/uploads/vouchers/" + nombre;
        }
        const datos = await pagosRepository.registrarPago({ id_cita: cita, metodo_pago: metodo, monto: Number(monto), voucher_url });
        if (!datos) {
            return res.status(409).json({ ok: false, mensaje: "La cita no admite otro adelanto en este momento." });
        }
        guardado = true;
        return res.status(201).json({ ok: true, mensaje: "Pago registrado. Pendiente de validación.", datos: { id_pago: datos.id_pago } });
    } catch (error) {
        console.error("Error registrando pago:", error.code || error.name);
        return res.status(500).json({ ok: false, mensaje: "No pudimos registrar el pago." });
    } finally {
        if (destino && !guardado) await fs.unlink(destino).catch(() => {});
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
