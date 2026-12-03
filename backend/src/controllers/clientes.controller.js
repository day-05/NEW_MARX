const clientesRepository =
    require("../repositories/clientes.repository");
async function buscarClientePorDni(req, res) {
    try {
        const { dni } = req.params;
        if (!dni) {
            return res.status(400).json({
                ok: false,
                mensaje: "Debe proporcionar un DNI"
            });
        }
        if (!/^\d{8}$/.test(dni)) {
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
    try {
        const {
            dni,
            nombres,
            apellidos,
            telefono,
            email,
            direccion
        } = req.body;
        // =========================
        // VALIDACIONES
        // =========================
        if (!dni || !nombres || !apellidos || !email) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "DNI, nombres, apellidos y email son obligatorios."
            });
        }
        if (!/^\d{8}$/.test(dni)) {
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
            return res.status(409).json({
                ok: false,
                mensaje:
                    "Ya existe un cliente registrado con ese DNI."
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
            datos: cliente
        });
    } catch (error) {
        console.error(
            "Error al registrar cliente:",
            error
        );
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