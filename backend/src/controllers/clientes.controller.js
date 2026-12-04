const clientesRepository =
    require("../repositories/clientes.repository");
const { firmarReserva } = require("../utils/auth");

const accesoReserva = (id) => ({ id_cliente: id, token_reserva: firmarReserva("crear-cita", id) });
async function buscarClientePorDni(req, res) {
    res.set("Cache-Control", "no-store");
    try {
        const { dni } = req.params;
        if (!dni) {
            return res.status(400).json({
                ok: false,
                mensaje: "Debe proporcionar un DNI"
            });
        }
        if (!/^\d{8}$/.test(dni) || dni === "00000000") {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "El DNI debe contener exactamente 8 dígitos"
            });
        }
        const cliente =
            await clientesRepository
                .obtenerClientePorDni(dni);
        if (!cliente) {
            return res.status(404).json({
                ok: false,
                encontrado: false,
                mensaje:
                    "Cliente no encontrado"
            });
        }
        res.json({
            ok: true,
            encontrado: true,
            datos: cliente
        });
    } catch (error) {
        console.error(
            "Error al buscar cliente:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "Error interno al buscar el cliente"
        });
    }
}
async function registrarCliente(req, res) {
    res.set("Cache-Control", "no-store");
    try {
        const {
            dni,
            nombres,
            apellidos,
            telefono,
            email,
            direccion
        } = req.body || {};
        // =========================
        // VALIDACIONES
        // =========================
        if (![dni, nombres, apellidos, email].every((campo) => typeof campo === "string" && campo.trim()) ||
            nombres.length > 100 || apellidos.length > 100 || email.length > 150 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            [telefono, direccion].some((campo) => campo != null && typeof campo !== "string") ||
            telefono?.length > 20 || direccion?.length > 200) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "DNI, nombres, apellidos y email son obligatorios."
            });
        }
        if (!/^\d{8}$/.test(dni) || dni === "00000000") {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "El DNI debe contener exactamente 8 dígitos."
            });
        }
        // =========================
        // VERIFICAR SI YA EXISTE
        // =========================
        const clienteExistente =
            await clientesRepository
                .obtenerClientePorDni(dni);
        if (clienteExistente) {
            const normalizar = (texto) => texto?.trim().toLocaleLowerCase("es-PE");
            if ([["email", email], ["nombres", nombres], ["apellidos", apellidos]]
                .every(([campo, valor]) => normalizar(clienteExistente[campo]) === normalizar(valor))) {
                return res.json({ ok: true, datos: accesoReserva(clienteExistente.id_cliente) });
            }
            return res.status(409).json({
                ok: false,
                mensaje: "Los datos no coinciden. Revisa tu nombre y correo o contacta al estudio."
            });
        }
        // =========================
        // CREAR CLIENTE
        // =========================
        const cliente =
            await clientesRepository.crearCliente({
                dni: dni.trim(),
                nombres:
                    nombres.trim().toUpperCase(),
                apellidos:
                    apellidos.trim().toUpperCase(),
                telefono:
                    telefono ? telefono.trim() : null,
                email:
                    email ? email.trim().toLowerCase() : null,
                direccion:
                    direccion ? direccion.trim() : null
            });
        res.status(201).json({
            ok: true,
            mensaje:
                "Cliente registrado correctamente.",
            datos: accesoReserva(cliente.id_cliente)
        });
    } catch (error) {
        if ([2601, 2627].includes(error.number)) {
            return res.status(409).json({ ok: false, mensaje: "El registro cambió. Verifica los datos e inténtalo de nuevo." });
        }
        console.error("Error al registrar cliente:", error.code || error.name);
        res.status(500).json({
            ok: false,
            mensaje:
                "Error interno al registrar el cliente."
        });
    }
}
module.exports = {
    buscarClientePorDni,
    registrarCliente
};
