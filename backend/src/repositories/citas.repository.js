const {
    sql,
    poolPromise
} = require("../config/database");
const auditoria = require("./auditoria-citas.repository");

async function auditarCambio(evento, operacion) {
    const tx = new sql.Transaction(await poolPromise);
    await tx.begin();
    try {
        const cambio = await operacion(tx);
        if (cambio) await auditoria.registrar(tx, { ...evento, antes: cambio.estado_anterior, despues: cambio.estado_posterior });
        await tx.commit();
        return cambio;
    } catch (error) {
        await tx.rollback().catch(() => {});
        throw error;
    }
}

async function bloquearFecha(transaction, fecha) {
    const { recordset } = await transaction.request()
        .input("recurso", sql.NVarChar(255), "YulisaSpa:agenda:" + fecha)
        .query(`DECLARE @resultado int;
            EXEC @resultado = sys.sp_getapplock @Resource=@recurso, @LockMode='Exclusive',
                @LockOwner='Transaction', @LockTimeout=5000;
            SELECT @resultado AS resultado;`);
    if (recordset[0].resultado < 0) {
        throw Object.assign(new Error("Reintenta la consulta de agenda."), { estado: 409 });
    }
}

async function trabajadoraActiva(id, fuente) {
    const conexion = fuente || await poolPromise;
    const { recordset } = await conexion.request().input("id", sql.Int, id).query(`
        SELECT 1 AS activa FROM dbo.trabajadores t JOIN dbo.usuarios u ON u.id_usuario=t.id_usuario
        WHERE t.id_trabajador=@id AND t.estado=1 AND u.estado=1 AND u.id_rol=2;`);
    return recordset.length > 0;
}

async function crearCita(datos) {
    const pool = await poolPromise;
    const transaction =
        new sql.Transaction(pool);
    try {
        await transaction.begin();
        await bloquearFecha(transaction, datos.fecha);
        if (datos.id_trabajador != null && !await trabajadoraActiva(datos.id_trabajador, transaction)) {
            throw Object.assign(new Error("La trabajadora no está disponible para reservas."), { estado: 400 });
        }
        const registros = await obtenerDuracionServiciosDetalle(datos.servicios, transaction);
        if (registros.length !== datos.servicios.length) {
            throw Object.assign(new Error("Uno o más servicios no están disponibles."), { estado: 400 });
        }
        const detalle = datos.servicios.map((s) => {
            const servicio = registros.find((r) => r.id_servicio === s.id_servicio);
            return { ...s, precio_unitario: servicio.precio, minutos: servicio.duracion_minutos };
        });
        const [hora, minuto] = datos.hora_inicio.split(":").map(Number);
        const fin = hora * 60 + minuto + detalle.reduce((total, s) => total + s.minutos * s.cantidad, 0);
        if (fin >= 1440) throw Object.assign(new Error("El tratamiento terminaría al día siguiente."), { estado: 400 });
        const hora_fin = [Math.floor(fin / 60), fin % 60].map((v) => String(v).padStart(2, "0")).join(":");
        if ((await verificarDisponibilidad({ ...datos, hora_fin, id_trabajador: null }, transaction)).length) {
            throw Object.assign(new Error("La agenda ya tiene una cita en ese horario."), { estado: 409 });
        }
        // ==========================
        // CREAR CITA
        // ==========================
        const resultadoCita =
            await transaction
                .request()
                .input(
                    "id_cliente",
                    sql.Int,
                    datos.id_cliente
                )
                .input(
                    "id_trabajador",
                    sql.Int,
                    datos.id_trabajador || null
                )
                .input(
                    "fecha",
                    sql.Date,
                    datos.fecha
                )
                .input(
                    "hora_inicio",
                    sql.VarChar(8),
                    datos.hora_inicio
                )
                .input("hora_fin", sql.VarChar(8), hora_fin)
                .input(
                    "estado",
                    sql.VarChar(30),
                    "PENDIENTE"
                )
                .input(
                    "observaciones",
                    sql.VarChar(500),
                    datos.observaciones || null
                )
                .query(`
                    INSERT INTO citas
                    (
                        id_cliente,
                        id_trabajador,
                        fecha,
                        hora_inicio,
                        hora_fin,
                        estado,
                        observaciones,
                        fecha_creacion
                    )
                    OUTPUT
                        INSERTED.id_cita,
                        INSERTED.id_cliente,
                        INSERTED.id_trabajador,
                        INSERTED.fecha,
                        INSERTED.hora_inicio,
                        INSERTED.hora_fin,
                        INSERTED.estado,
                        INSERTED.observaciones,
                        INSERTED.fecha_creacion
                    VALUES
                    (
                        @id_cliente,
                        @id_trabajador,
                        @fecha,
                        @hora_inicio,
                        @hora_fin,
                        @estado,
                        @observaciones,
                        SYSDATETIME()
                    );
                `);
        const cita =
            resultadoCita.recordset[0];
        // ==========================
        // AGREGAR SERVICIOS
        // ==========================
        for (
            const servicio
            of detalle
        ) {
            await transaction
                .request()
                .input(
                    "id_cita",
                    sql.Int,
                    cita.id_cita
                )
                .input(
                    "id_servicio",
                    sql.Int,
                    servicio.id_servicio
                )
                .input(
                    "cantidad",
                    sql.Int,
                    servicio.cantidad
                )
                .input(
                    "precio_unitario",
                    sql.Decimal(10, 2),
                    servicio.precio_unitario
                )
                .query(`
                    INSERT INTO cita_detalle
                    (
                        id_cita,
                        id_servicio,
                        cantidad,
                        precio_unitario
                    )
                    VALUES
                    (
                        @id_cita,
                        @id_servicio,
                        @cantidad,
                        @precio_unitario
                    );
                `);
        }
        await auditoria.registrar(transaction, { operacion: "creacion", cita: cita.id_cita, actor: datos.id_cliente,
            tipo: "cliente", origen: "reserva", despues: cita.estado });
        await transaction.commit();
        return cita;
    } catch (error) {
        await transaction.rollback().catch(() => {});
        throw error;
    }
}
async function obtenerCitas(idTrabajador = null) {
    const pool = await poolPromise;
    const resultado = await pool
        .request()
        .input("id_trabajador", sql.Int, idTrabajador)
        .query(`
            SELECT
                c.id_cita,
                c.fecha,
                CONVERT(char(8), c.hora_inicio, 108) AS hora_inicio,
                CONVERT(char(8), c.hora_fin, 108) AS hora_fin,
                c.estado,
                c.observaciones,
                c.fecha_creacion,
                cl.id_cliente,
                cl.dni,
                cl.nombres,
                cl.apellidos,
                cl.telefono,
                cl.email,
                t.id_trabajador,
                t.nombres AS trabajador_nombres,
                t.apellidos AS trabajador_apellidos
            FROM citas c
            INNER JOIN clientes cl
                ON c.id_cliente = cl.id_cliente
            LEFT JOIN trabajadores t
                ON c.id_trabajador = t.id_trabajador
            WHERE @id_trabajador IS NULL OR c.id_trabajador = @id_trabajador
            ORDER BY
                c.fecha DESC,
                c.hora_inicio DESC;
        `);
    return resultado.recordset;
}
async function asignarTrabajador(idCita, idTrabajador, usuario) {
    const cambio = await auditarCambio({ operacion: "asignacion", cita: idCita, actor: usuario, tipo: "equipo", origen: "administracion" }, async tx => {
        const { recordset } = await tx.request()
        .input("id_cita", sql.Int, idCita)
        .input("id_trabajador", sql.Int, idTrabajador)
        .query(`
            UPDATE c SET id_trabajador = @id_trabajador
            OUTPUT INSERTED.id_cita, INSERTED.id_trabajador, DELETED.estado AS estado_anterior, INSERTED.estado AS estado_posterior
            FROM citas c
            WHERE c.id_cita = @id_cita AND c.estado IN ('PENDIENTE', 'CONFIRMADA')
                AND (@id_trabajador IS NULL OR EXISTS (
                    SELECT 1 FROM trabajadores t JOIN usuarios u ON t.id_usuario = u.id_usuario
                    WHERE t.id_trabajador = @id_trabajador AND t.estado = 1 AND u.estado = 1 AND u.id_rol = 2
                ));
        `);
        return recordset[0];
    });
    return cambio ? { id_cita: cambio.id_cita, id_trabajador: cambio.id_trabajador } : null;
}
async function obtenerDetalleCita(idCita) {
    const pool =
        await poolPromise;
    const resultado =
        await pool
            .request()
            .input(
                "id_cita",
                sql.Int,
                idCita
            )
            .query(`
                SELECT
                    cd.id_cita,
                    cd.id_servicio,
                    s.nombre,
                    s.descripcion,
                    cd.cantidad,
                    cd.precio_unitario,
                    cd.subtotal
                FROM cita_detalle cd
                INNER JOIN servicios s
                    ON cd.id_servicio =
                       s.id_servicio
                WHERE
                    cd.id_cita = @id_cita
                ORDER BY
                    s.nombre;
            `);
    return resultado.recordset;
}
async function verificarDisponibilidad(datos, fuente) {
    const pool = fuente || await poolPromise;
    const resultado =
        await pool
            .request()
            .input("trabajadora", sql.Int, datos.id_trabajador ?? null)
            .input("cita_excluida", sql.Int, datos.excluir ?? null)
            .input(
                "fecha",
                sql.Date,
                datos.fecha
            )
            .input(
                "hora_inicio",
                sql.VarChar(8),
                datos.hora_inicio
            )
            .input(
                "hora_fin",
                sql.VarChar(8),
                datos.hora_fin
            )
            .query(`
                SELECT
                    id_cita,
                    fecha,
                    hora_inicio,
                    hora_fin,
                    estado
                FROM citas c
                OUTER APPLY (
                    SELECT SUM(CONVERT(bigint, d.cantidad) * s.duracion_minutos) AS minutos
                    FROM cita_detalle d JOIN servicios s ON s.id_servicio = d.id_servicio
                    WHERE c.hora_fin IS NULL AND d.id_cita = c.id_cita
                ) detalle
                WHERE
                    fecha = @fecha
                    AND (@cita_excluida IS NULL OR c.id_cita <> @cita_excluida)
                    AND (@trabajadora IS NULL OR c.id_trabajador = @trabajadora OR c.id_trabajador IS NULL)
                    AND estado NOT IN
                    (
                        'CANCELADA',
                        'RECHAZADA'
                    )
                    AND
                    (
                        (
                            @hora_inicio < c.hora_fin
                            OR (c.hora_fin IS NULL AND
                                DATEDIFF(MINUTE, '00:00', CONVERT(time, @hora_inicio)) <
                                DATEDIFF(MINUTE, '00:00', c.hora_inicio) + ISNULL(detalle.minutos, 1))
                        )
                        AND
                        @hora_fin > hora_inicio
                    );
            `);
    return resultado.recordset;
}

async function citasDelCliente(id) {
    const pool = await poolPromise;
    const { recordset } = await pool.request().input("cliente", sql.Int, id).query(`
        SELECT TOP (30) id_cita, CONVERT(char(10),fecha,23) AS fecha,
            CONVERT(char(5),hora_inicio,108) AS hora, estado
        FROM dbo.citas WHERE id_cliente=@cliente ORDER BY fecha DESC,hora_inicio DESC,id_cita DESC;`);
    return recordset;
}

async function modificarAgenda(id, { accion, fecha, hora_inicio }, { cliente = null, usuario } = {}) {
    const pool = await poolPromise;
    const tx = new sql.Transaction(pool);
    try {
        await tx.begin();
        if (accion === "reprogramar") await bloquearFecha(tx, fecha);
        const { recordset: [cita] } = await tx.request().input("id", sql.Int, id).input("cliente", sql.Int, cliente).query(`
            SELECT c.estado, CONVERT(char(10),c.fecha,23) fecha, CONVERT(char(5),c.hora_inicio,108) hora,
                COALESCE(DATEDIFF(MINUTE, c.hora_inicio, c.hora_fin), detalle.minutos) AS minutos
            FROM dbo.citas c WITH (UPDLOCK, HOLDLOCK)
            OUTER APPLY (SELECT SUM(CONVERT(bigint, d.cantidad) * s.duracion_minutos) AS minutos
                FROM dbo.cita_detalle d JOIN dbo.servicios s ON s.id_servicio=d.id_servicio
                WHERE d.id_cita=c.id_cita AND c.hora_fin IS NULL) detalle
            WHERE c.id_cita=@id AND (@cliente IS NULL OR c.id_cliente=@cliente);`);
        if (!cita && cliente !== null) throw Object.assign(new Error("Cita no encontrada."), { estado: 404 });
        if (!cita || !["PENDIENTE", "CONFIRMADA"].includes(cita.estado)) {
            throw Object.assign(new Error("La cita no está disponible para esta operación."), { estado: 409 });
        }
        if (cliente !== null && Date.parse(`${cita.fecha}T${cita.hora}:00-05:00`) <= Date.now()) {
            throw Object.assign(new Error("Solo se pueden modificar citas futuras."), { estado: 409 });
        }
        let horaFin = null;
        if (accion === "reprogramar") {
            const [h, m] = hora_inicio.split(":").map(Number);
            const fin = h * 60 + m + Number(cita.minutos);
            if (!cita.minutos || fin >= 1440) throw Object.assign(new Error("La duración no cabe en el nuevo horario."), { estado: 400 });
            horaFin = [Math.floor(fin / 60), fin % 60].map(n => String(n).padStart(2, "0")).join(":");
            const conflictos = await verificarDisponibilidad({ fecha, hora_inicio, hora_fin: horaFin, excluir: id }, tx);
            if (conflictos.length) throw Object.assign(new Error("El nuevo horario se cruza con otra cita."), { estado: 409 });
        }
        const resultado = await tx.request().input("id", sql.Int, id)
            .input("fecha", sql.Date, fecha || null)
            .input("inicio", sql.VarChar(8), hora_inicio || null).input("fin", sql.VarChar(8), horaFin)
            .query(accion === "cancelar" ? `UPDATE dbo.citas SET estado='CANCELADA'
                OUTPUT INSERTED.id_cita, INSERTED.estado WHERE id_cita=@id;`
                : `UPDATE dbo.citas SET fecha=@fecha, hora_inicio=CONVERT(time,@inicio), hora_fin=CONVERT(time,@fin)
                OUTPUT INSERTED.id_cita, INSERTED.estado, INSERTED.fecha, INSERTED.hora_inicio, INSERTED.hora_fin WHERE id_cita=@id;`);
        await auditoria.registrar(tx, { operacion: accion === "cancelar" ? "cancelacion" : "reprogramacion",
            cita: id, actor: cliente ?? usuario, tipo: cliente ? "cliente" : "equipo", origen: cliente ? "portal" : "administracion",
            antes: cita.estado, despues: resultado.recordset[0].estado });
        await tx.commit();
        return resultado.recordset[0];
    } catch (error) {
        await tx.rollback().catch(() => {});
        if (error.number === 1205) throw Object.assign(new Error("La agenda cambió. Reintenta la consulta."), { estado: 409 });
        throw error;
    }
}
async function obtenerDuracionServicios(
    servicios
) {
    const pool =
        await poolPromise;
    const ids =
        servicios.map(
            servicio =>
                servicio.id_servicio
        );
    if (ids.length === 0) {
        return 0;
    }
    const parametros =
        ids.map(
            (_, index) =>
                `@id${index}`
        );
    const request =
        pool.request();
    ids.forEach(
        (id, index) => {
            request.input(
                `id${index}`,
                sql.Int,
                id
            );
        }
    );
    const resultado =
        await request.query(`
            SELECT
                id_servicio,
                nombre,
                precio,
                duracion_minutos
            FROM servicios
            WHERE
                id_servicio IN
                (${parametros.join(",")})
                AND estado = 1 AND precio IS NOT NULL;
        `);
    return resultado.recordset;
}
async function obtenerDuracionServiciosDetalle(
    servicios, fuente
) {
    const pool = fuente || await poolPromise;
    const ids =
        servicios.map(
            servicio =>
                Number(
                    servicio.id_servicio
                )
        );
    if (ids.length === 0) {
        return [];
    }
    const parametros =
        ids.map(
            (_, index) =>
                `@id${index}`
        );
    const request =
        pool.request();
    ids.forEach(
        (id, index) => {
            request.input(
                `id${index}`,
                sql.Int,
                id
            );
        }
    );
    const resultado =
        await request.query(`
            SELECT
                id_servicio,
                nombre,
                precio,
                duracion_minutos
            FROM servicios
            WHERE
                id_servicio IN
                (${parametros.join(",")})
                AND estado = 1 AND precio IS NOT NULL;
        `);
    return resultado.recordset;
}
async function obtenerCitasPorTrabajador(idTrabajador) {
    const pool = await poolPromise;
    const resultado = await pool
        .request()
        .input("id_trabajador", sql.Int, idTrabajador)
        .query(`
            SELECT
                c.id_cita,
                c.fecha,
                c.hora_inicio,
                c.hora_fin,
                c.estado,
                c.observaciones,
                c.fecha_creacion,
                cl.id_cliente,
                cl.dni,
                cl.nombres,
                cl.apellidos,
                cl.telefono,
                cl.email
            FROM citas c
            INNER JOIN clientes cl
                ON c.id_cliente = cl.id_cliente
            WHERE c.id_trabajador = @id_trabajador
              AND c.estado = 'CONFIRMADA'
            ORDER BY
                c.fecha ASC,
                c.hora_inicio ASC;
        `);
    return resultado.recordset;
}
async function obtenerCitasParaAtenderTemp() {
    const pool = await poolPromise;
    const resultado = await pool.request().query(`
        SELECT
            c.id_cita,
            c.fecha,
            c.hora_inicio,
            c.hora_fin,
            c.estado,
            c.observaciones,
            c.fecha_creacion,
            cl.id_cliente,
            cl.dni,
            cl.nombres,
            cl.apellidos,
            cl.telefono,
            cl.email,
            t.nombres AS nombre_trabajador
        FROM citas c
        INNER JOIN clientes cl ON c.id_cliente = cl.id_cliente
        LEFT JOIN trabajadores t ON c.id_trabajador = t.id_trabajador
        WHERE c.estado = 'CONFIRMADA' -- Trae todas las que ya pagaron y fueron aprobadas
        ORDER BY c.fecha ASC, c.hora_inicio ASC;
    `);
    return resultado.recordset;
}
async function agregarServicioACita(idCita, idServicio, cantidad, usuario) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    try {
        await transaction.begin();
        // ==========================================
        // VERIFICAR CITA
        // ==========================================
        const citaResultado = await transaction
            .request()
            .input(
                "id_cita",
                sql.Int,
                idCita
            )
            .query(`
                SELECT
                    id_cita,
                    estado
                FROM citas
                WHERE id_cita = @id_cita;
            `);
        if (citaResultado.recordset.length === 0) {
            throw new Error("CITA_NO_ENCONTRADA");
        }
        const cita = citaResultado.recordset[0];
        // Una cita finalizada no debe modificarse
        if (
            cita.estado === "ATENDIDA" ||
            cita.estado === "CANCELADA" ||
            cita.estado === "RECHAZADA"
        ) {
            throw new Error("CITA_NO_MODIFICABLE");
        }
        // ==========================================
        // OBTENER SERVICIO
        // ==========================================
        const servicioResultado = await transaction
            .request()
            .input(
                "id_servicio",
                sql.Int,
                idServicio
            )
            .query(`
                SELECT
                    id_servicio,
                    nombre,
                    precio,
                    estado
                FROM servicios
                WHERE id_servicio = @id_servicio;
            `);
        if (servicioResultado.recordset.length === 0) {
            throw new Error("SERVICIO_NO_ENCONTRADO");
        }
        const servicio = servicioResultado.recordset[0];
        if (!servicio.estado) {
            throw new Error("SERVICIO_INACTIVO");
        }
        if (servicio.precio === null) throw new Error("SERVICIO_REQUIERE_COTIZACION");
        // ==========================================
        // VERIFICAR CANTIDAD
        // ==========================================
        const cantidadNumerica = Number(cantidad);
        if (
            !Number.isInteger(cantidadNumerica) ||
            cantidadNumerica <= 0
        ) {
            throw new Error("CANTIDAD_INVALIDA");
        }
        // ==========================================
        // BUSCAR SI EL SERVICIO YA ESTÁ EN LA CITA
        // ==========================================
        const detalleResultado = await transaction
            .request()
            .input(
                "id_cita",
                sql.Int,
                idCita
            )
            .input(
                "id_servicio",
                sql.Int,
                idServicio
            )
            .query(`
                SELECT
                    id_cita,
                    id_servicio,
                    cantidad,
                    precio_unitario
                FROM cita_detalle
                WHERE
                    id_cita = @id_cita
                    AND id_servicio = @id_servicio;
            `);
        // ==========================================
        // SI YA EXISTE → AUMENTAR CANTIDAD
        // ==========================================
        if (detalleResultado.recordset.length > 0) {
            await transaction
                .request()
                .input(
                    "id_cita",
                    sql.Int,
                    idCita
                )
                .input(
                    "id_servicio",
                    sql.Int,
                    idServicio
                )
                .input(
                    "cantidad",
                    sql.Int,
                    cantidadNumerica
                )
                .input(
                    "precio_unitario",
                    sql.Decimal(10, 2),
                    servicio.precio
                )
                .query(`
                    UPDATE cita_detalle
                    SET
                        cantidad = cantidad + @cantidad,
                        precio_unitario = @precio_unitario
                    WHERE
                        id_cita = @id_cita
                        AND id_servicio = @id_servicio;
                `);
        }
        // ==========================================
        // SI NO EXISTE → CREAR DETALLE
        // ==========================================
        else {
            await transaction
                .request()
                .input(
                    "id_cita",
                    sql.Int,
                    idCita
                )
                .input(
                    "id_servicio",
                    sql.Int,
                    idServicio
                )
                .input(
                    "cantidad",
                    sql.Int,
                    cantidadNumerica
                )
                .input(
                    "precio_unitario",
                    sql.Decimal(10, 2),
                    servicio.precio
                )
                .query(`
                    INSERT INTO cita_detalle
                    (
                        id_cita,
                        id_servicio,
                        cantidad,
                        precio_unitario
                    )
                    VALUES
                    (
                        @id_cita,
                        @id_servicio,
                        @cantidad,
                        @precio_unitario
                    );
                `);
        }
        await auditoria.registrar(transaction, { operacion: "agregar_servicio", cita: idCita, actor: usuario,
            tipo: "equipo", origen: "administracion", antes: cita.estado, despues: cita.estado });
        await transaction.commit();
        return {
            id_cita: idCita,
            id_servicio: idServicio,
            servicio: servicio.nombre,
            cantidad_agregada: cantidadNumerica,
            precio_unitario: Number(servicio.precio)
        };
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}
async function actualizarEstadoCita(idCita, estado, trabajador, usuario) {
    const estadosPermitidos = [
        "PENDIENTE",
        "CONFIRMADA",
        "ATENDIDA",
        "CANCELADA",
        "RECHAZADA"
    ];
    if (!estadosPermitidos.includes(estado)) {
        throw new Error("ESTADO_NO_VALIDO");
    }
    const cambio = await auditarCambio({ operacion: estado === "CANCELADA" ? "cancelacion" : "cambio_estado",
        cita: idCita, actor: usuario, tipo: "equipo", origen: "administracion" }, async tx => {
        const { recordset } = await tx.request()
        .input("id_cita", sql.Int, idCita)
        .input("trabajador", sql.Int, trabajador)
        .input("estado", sql.VarChar(30), estado)
        .query(`
            UPDATE citas
            SET estado = @estado
            OUTPUT DELETED.estado AS estado_anterior, INSERTED.estado AS estado_posterior
            WHERE id_cita = @id_cita AND estado IN ('PENDIENTE','CONFIRMADA')
                AND (@trabajador IS NULL OR (id_trabajador=@trabajador AND estado='CONFIRMADA'));
        `);
        return recordset[0];
    });
    if (!cambio) {
        throw Object.assign(new Error("La cita cambió o ya no está disponible."), { estado: 409 });
    }
    return {
        id_cita: idCita,
        estado: estado
    };
}
module.exports = {
    asignarTrabajador,
    modificarAgenda,
    citasDelCliente,
    trabajadoraActiva,
    crearCita,
    obtenerCitas,
    obtenerCitasPorTrabajador,
    obtenerDetalleCita,
    verificarDisponibilidad,
    obtenerDuracionServicios,
    obtenerDuracionServiciosDetalle,
    obtenerCitasParaAtenderTemp,
    agregarServicioACita,
    actualizarEstadoCita
};
