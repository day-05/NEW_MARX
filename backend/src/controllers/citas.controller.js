const citasRepository =
    require("../repositories/citas.repository");
const { comprobarReserva, firmarReserva } = require("../utils/auth");
function serviciosValidos(servicios) {
    return Array.isArray(servicios) && servicios.length >= 1 && servicios.length <= 30 &&
        servicios.every((s) => Number.isInteger(s?.id_servicio) && s.id_servicio > 0 && s.id_servicio <= 2147483647 &&
            Number.isInteger(s.cantidad) && s.cantidad >= 1 && s.cantidad <= 99) &&
        new Set(servicios.map((s) => s.id_servicio)).size === servicios.length;
}

function momentoValido(fecha, hora) {
    if (typeof fecha !== "string" || typeof hora !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hora)) return false;
    const fechaUtc = new Date(fecha + "T00:00:00Z");
    return Number.isFinite(fechaUtc.valueOf()) && fechaUtc.toISOString().slice(0, 10) === fecha;
}

function idCitaValido(id) {
    return Number.isInteger(id) && id > 0 && id <= 2147483647;
}

async function crearCita(req, res) {
    res.set("Cache-Control", "no-store");
    try {
        const {
            id_cliente,
            id_trabajador,
            fecha,
            hora_inicio,
            observaciones,
            servicios
        } = req.body || {};
        // ==========================
        // VALIDACIONES
        // ==========================
        if (
            !Number.isInteger(id_cliente) || id_cliente <= 0 || id_cliente > 2147483647 ||
            !momentoValido(fecha, hora_inicio) ||
            (id_trabajador != null && (!Number.isInteger(id_trabajador) || id_trabajador <= 0 || id_trabajador > 2147483647)) ||
            (observaciones != null && (typeof observaciones !== "string" || observaciones.length > 500))
        ) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "Cliente, fecha y hora son obligatorios."
            });
        }
        if (
            !serviciosValidos(servicios)
        ) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "Debe seleccionar al menos un servicio."
            });
        }
        if (!comprobarReserva(req, "crear-cita", id_cliente)) {
            return res.status(403).json({ ok: false, mensaje: "Verifica nuevamente tus datos para reservar." });
        }
        // ==========================
        // CREAR CITA
        // ==========================
        const cita =
            await citasRepository.crearCita({
                id_cliente,
                id_trabajador,
                fecha,
                hora_inicio,
                observaciones,
                servicios
            });
        console.info(JSON.stringify({ evento: "cita.creada", cita: cita.id_cita }));
        res.status(201).json({
            ok: true,
            mensaje:
                "Cita registrada correctamente.",
            datos: { ...cita, token_pago: firmarReserva("adelanto-cita", cita.id_cita) }
        });
    } catch (error) {
        if (error.estado === 400 || error.estado === 409) {
            return res.status(error.estado).json({ ok: false, mensaje: error.message });
        }
        console.error(
            "Error al crear cita:",
            error.code || error.name
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "Error interno al registrar la cita."
        });
    }
}
async function obtenerCitas(req, res) {
    try {
        const citas =
            await citasRepository
                .obtenerCitas(req.usuario.id_rol === 2 ? req.usuario.id_trabajador : null);
        res.json({
            ok: true,
            datos:
                citas
        });
    } catch (error) {
        console.error(
            "Error obteniendo citas:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "No se pudieron obtener las citas."
        });
    }
}
async function obtenerDetalleCita(req, res) {
    try {
        const idCita =
            Number(
                req.params.id
            );
        if (!idCita) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "El ID de la cita no es válido."
            });
        }
        const detalle =
            await citasRepository
                .obtenerDetalleCita(
                    idCita
                );
        res.json({
            ok: true,
            datos:
                detalle
        });
    } catch (error) {
        console.error(
            "Error obteniendo detalle:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "No se pudo obtener el detalle de la cita."
        });
    }
}
async function verificarDisponibilidad(
    req,
    res
) {
    try {
        const {
            id_trabajador,
            fecha,
            hora_inicio,
            hora_fin
        } = req.body;
        if (
            !idCitaValido(Number(id_trabajador)) || !momentoValido(fecha, hora_inicio) ||
            !momentoValido(fecha, hora_fin) || hora_fin <= hora_inicio
        ) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "Faltan datos para verificar disponibilidad."
            });
        }
        if (!await citasRepository.trabajadoraActiva(Number(id_trabajador))) {
            return res.status(400).json({ ok: false, mensaje: "La trabajadora indicada no está activa." });
        }
        const citas =
            await citasRepository
                .verificarDisponibilidad({
                    id_trabajador:
                        Number(id_trabajador),
                    fecha,
                    hora_inicio,
                    hora_fin
                });
        res.json({
            ok: true,
            disponible: citas.length === 0
        });
    } catch (error) {
        console.error(
            "Error verificando disponibilidad:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "No se pudo verificar la disponibilidad."
        });
    }
}
async function calcularDuracionServicios(
    req,
    res
) {
    try {
        const servicios =
            req.body.servicios;
        if (
            !Array.isArray(servicios) ||
            servicios.length === 0
        ) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "Debe seleccionar al menos un servicio."
            });
        }
        const serviciosDB =
            await citasRepository
                .obtenerDuracionServicios(
                    servicios
                );
        if (
            serviciosDB.length !==
            servicios.length
        ) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "Uno o más servicios no existen o están inactivos."
            });
        }
        let duracionTotal = 0;
        serviciosDB.forEach(
            servicio => {
                const seleccionado =
                    servicios.find(
                        item =>
                            Number(
                                item.id_servicio
                            ) ===
                            servicio.id_servicio
                    );
                const cantidad =
                    Number(
                        seleccionado.cantidad || 1
                    );
                duracionTotal +=
                    servicio.duracion_minutos *
                    cantidad;
            }
        );
        res.json({
            ok: true,
            duracion_total_minutos:
                duracionTotal,
            servicios:
                serviciosDB
        });
    } catch (error) {
        console.error(
            "Error calculando duración:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "No se pudo calcular la duración."
        });
    }
}
function obtenerHoraFinMatematica(horaInicio, duracionMinutos) {
    const partes = horaInicio.split(":").map(Number);
    let horas = partes[0];
    let minutos = partes[1];
    minutos += duracionMinutos;
    horas += Math.floor(minutos / 60);
    minutos = minutos % 60;
    if (horas >= 24) {
        horas = horas % 24;
    }
    return (
        String(horas).padStart(2, "0") +
        ":" +
        String(minutos).padStart(2, "0") +
        ":00"
    );
}
async function calcularHoraFin(req, res) {
    try {
        const { hora_inicio, duracion_minutos } = req.body;
        if (!hora_inicio || duracion_minutos === undefined) {
            return res.status(400).json({
                ok: false,
                mensaje: "Debe indicar hora_inicio y duracion_minutos."
            });
        }
        const duracion = Number(duracion_minutos);
        if (!Number.isFinite(duracion) || duracion <= 0) {
            return res.status(400).json({
                ok: false,
                mensaje: "La duración debe ser mayor que cero."
            });
        }
        // Aquí llamamos a la función auxiliar con el nuevo nombre
        const horaFin = obtenerHoraFinMatematica(hora_inicio, duracion);
        return res.json({
            ok: true,
            hora_inicio,
            duracion_minutos: duracion,
            hora_fin: horaFin
        });
    } catch (error) {
        console.error("Error calculando hora fin:", error);
        return res.status(500).json({
            ok: false,
            mensaje: "No se pudo calcular la hora final."
        });
    }
}
async function verificarReservaCompleta(req, res) {
    try {
        const {
            fecha,
            hora_inicio,
            servicios,
            id_trabajador
        } = req.body || {};
        // =========================
        // El colaborador es un filtro opcional.
        // =========================
        if (
            !momentoValido(fecha, hora_inicio) || !serviciosValidos(servicios) ||
            (id_trabajador != null && !idCitaValido(id_trabajador))
        ) {
            return res.status(400).json({
                ok: false,
                mensaje: "Faltan datos para verificar la reserva."
            });
        }
        if (id_trabajador != null && !await citasRepository.trabajadoraActiva(id_trabajador)) {
            return res.status(400).json({ ok: false, mensaje: "La trabajadora indicada no está activa." });
        }
        // =========================
        // OBTENER SERVICIOS
        // =========================
        const serviciosDB =
            await citasRepository
                .obtenerDuracionServiciosDetalle(
                    servicios
                );
        if (
            serviciosDB.length !==
            servicios.length
        ) {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "Uno o más servicios no existen o están inactivos."
            });
        }
        // =========================
        // CALCULAR DURACIÓN
        // =========================
        let duracionTotal = 0;
        serviciosDB.forEach(
            servicio => {
                const seleccionado =
                    servicios.find(
                        item =>
                            Number(
                                item.id_servicio
                            ) ===
                            servicio.id_servicio
                    );
                const cantidad =
                    Number(
                        seleccionado.cantidad || 1
                    );
                duracionTotal +=
                    servicio.duracion_minutos *
                    cantidad;
            }
        );
        // =========================
        // CALCULAR HORA FINAL
        // =========================
        const horaFin =
            obtenerHoraFinMatematica(
                hora_inicio,
                duracionTotal
            );
        if (Number(hora_inicio.slice(0, 2)) * 60 + Number(hora_inicio.slice(3)) + duracionTotal >= 1440) {
            return res.json({ ok: true, disponible: false, mensaje: "El tratamiento terminaría al día siguiente." });
        }
        // =========================
        // Verificar la duración solicitada en agenda.
        // =========================
        const conflictos =
            await citasRepository
                .verificarDisponibilidad({
                    fecha,
                    hora_inicio,
                    hora_fin: horaFin,
                    id_trabajador
                });
        const disponible =
            conflictos.length === 0;
        // =========================
        // RESPUESTA
        // =========================
        res.json({
            ok: true,
            disponible,
            fecha,
            hora_inicio,
            hora_fin: horaFin,
            duracion_total_minutos: duracionTotal,
            servicios: serviciosDB
        });
    } catch (error) {
        console.error(
            "Error verificando reserva completa:",
            error
        );
        res.status(500).json({
            ok: false,
            mensaje:
                "No se pudo verificar la reserva."
        });
    }
}

async function modificarAgenda(req, res) {
    const id = Number(req.params.id);
    const { accion, fecha, hora_inicio } = req.body || {};
    if (!idCitaValido(id) || !["cancelar", "reprogramar"].includes(accion) || (accion === "reprogramar" &&
        (!momentoValido(fecha, hora_inicio) || Date.parse(`${fecha}T${hora_inicio}:00-05:00`) <= Date.now()))) {
        return res.status(400).json({ ok: false, mensaje: "Indica la acción y, para reprogramar, una fecha y hora futuras." });
    }
    try {
        const datos = await citasRepository.modificarAgenda(id, accion === "reprogramar" ? { accion, fecha, hora_inicio } : { accion },
            { cliente: req.clientePortal ?? null, usuario: req.usuario?.id_usuario });
        console.info(JSON.stringify({ evento: `cita.${accion}`, cita: id, origen: req.clientePortal ? "portal" : "administracion" }));
        return res.json({ ok: true, datos });
    } catch (error) {
        if ([400, 404, 409].includes(error.estado)) return res.status(error.estado).json({ ok: false, mensaje: error.message });
        console.error("Error al modificar agenda:", error.code || error.name);
        return res.status(500).json({ ok: false, mensaje: "No se pudo modificar la cita." });
    }
}
// En tu controlador de citas:
async function listarCitasParaAtender(req, res) {
    try {
        const idTrabajador = 1; // ID fijo temporal para probar sin login
        const citas = await citasRepository.obtenerCitasPorTrabajador(idTrabajador);
        res.json(citas);
    } catch (error) {
        res.status(500).json({ mensaje: "Error al obtener citas" });
    }
}
async function agregarServicioACita(req, res) {
    try {
        const idCita = Number(req.params.id);
        const {
            id_servicio,
            cantidad
        } = req.body;
        // ==========================================
        // VALIDACIONES
        // ==========================================
        if (!idCita) {
            return res.status(400).json({
                ok: false,
                mensaje: "El ID de la cita no es válido."
            });
        }
        if (!id_servicio) {
            return res.status(400).json({
                ok: false,
                mensaje: "Debe indicar el servicio."
            });
        }
        const cantidadNumerica = Number(cantidad || 1);
        if (
            !Number.isInteger(cantidadNumerica) ||
            cantidadNumerica <= 0
        ) {
            return res.status(400).json({
                ok: false,
                mensaje: "La cantidad debe ser un número entero mayor que cero."
            });
        }
        // ==========================================
        // AGREGAR SERVICIO
        // ==========================================
        const resultado =
            await citasRepository.agregarServicioACita(
                idCita,
                Number(id_servicio),
                cantidadNumerica,
                req.usuario.id_usuario
            );
        return res.status(201).json({
            ok: true,
            mensaje:
                "Servicio agregado correctamente a la cita.",
            datos: resultado
        });
    } catch (error) {
        console.error(
            "Error agregando servicio a cita:",
            error
        );
        if (error.message === "CITA_NO_ENCONTRADA") {
            return res.status(404).json({
                ok: false,
                mensaje: "La cita no existe."
            });
        }
        if (error.message === "CITA_NO_MODIFICABLE") {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "La cita ya está finalizada o no puede modificarse."
            });
        }
        if (error.message === "SERVICIO_NO_ENCONTRADO") {
            return res.status(404).json({
                ok: false,
                mensaje:
                    "El servicio no existe."
            });
        }
        if (error.message === "SERVICIO_INACTIVO") {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "El servicio seleccionado está inactivo."
            });
        }
        if (error.message === "SERVICIO_REQUIERE_COTIZACION") {
            return res.status(409).json({ ok: false, mensaje: "El tratamiento requiere cotización antes de agregarse a la cita." });
        }
        if (error.message === "CANTIDAD_INVALIDA") {
            return res.status(400).json({
                ok: false,
                mensaje:
                    "La cantidad indicada no es válida."
            });
        }
        return res.status(500).json({
            ok: false,
            mensaje:
                "No se pudo agregar el servicio a la cita."
        });
    }
}
async function actualizarEstadoCita(req, res) {
    try {
        const idCita = Number(req.params.id);
        const { estado } = req.body;
        if (req.usuario.id_rol === 2 && estado !== "ATENDIDA") {
            return res.status(403).json({ ok: false, mensaje: "Tu cuenta solo puede finalizar una atención asignada." });
        }
        if (
            !Number.isInteger(idCita) ||
            idCita <= 0
        ) {
            return res.status(400).json({
                ok: false,
                mensaje: "El ID de la cita no es válido."
            });
        }
        if (!estado) {
            return res.status(400).json({
                ok: false,
                mensaje: "Debe indicar el estado de la cita."
            });
        }
        const estadosPermitidos = [
            "PENDIENTE",
            "CONFIRMADA",
            "ATENDIDA",
            "CANCELADA",
            "RECHAZADA"
        ];
        if (!estadosPermitidos.includes(estado)) {
            return res.status(400).json({
                ok: false,
                mensaje: "El estado indicado no es válido."
            });
        }
        const resultado =
            await citasRepository.actualizarEstadoCita(
                idCita,
                estado,
                req.usuario.id_rol === 2 ? req.usuario.id_trabajador : null,
                req.usuario.id_usuario
            );
        console.info(JSON.stringify({ evento: "cita.estado", cita: idCita, estado, usuario: req.usuario.id_usuario }));
        return res.json({
            ok: true,
            mensaje:
                `El estado de la cita cambió a ${estado}.`,
            datos: resultado
        });
    } catch (error) {
        if (error.estado === 409) return res.status(409).json({ ok: false, mensaje: error.message });
        console.error(
            "Error al actualizar estado de la cita:",
            error
        );
        if (
            error.message ===
            "CITA_NO_ENCONTRADA"
        ) {
            return res.status(404).json({
                ok: false,
                mensaje: "La cita no existe."
            });
        }
        if (
            error.message ===
            "ESTADO_NO_VALIDO"
        ) {
            return res.status(400).json({
                ok: false,
                mensaje: "El estado indicado no es válido."
            });
        }
        return res.status(500).json({
            ok: false,
            mensaje:
                "No se pudo actualizar el estado de la cita."
        });
    }
}

async function asignarTrabajador(req, res) {
    const id = Number(req.params.id);
    const trabajador = req.body.id_trabajador === null ? null : Number(req.body.id_trabajador);
    if (!Number.isInteger(id) || id < 1 || (trabajador !== null && (!Number.isInteger(trabajador) || trabajador < 1))) {
        return res.status(400).json({ ok: false, mensaje: "Indica una cita y una trabajadora válidas." });
    }
    const datos = await citasRepository.asignarTrabajador(id, trabajador, req.usuario.id_usuario);
    if (!datos) return res.status(409).json({ ok: false, mensaje: "La cita o la cuenta ya no admite la asignación." });
    return res.json({ ok: true, datos });
}
module.exports = {
    modificarAgenda,
    asignarTrabajador,
    crearCita,
    obtenerCitas,
    obtenerDetalleCita,
    verificarDisponibilidad,
    calcularDuracionServicios,
    calcularHoraFin,
    verificarReservaCompleta,
    listarCitasParaAtender,
    agregarServicioACita,
    actualizarEstadoCita
};
