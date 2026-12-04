const {
    sql,
    poolPromise
} = require("../config/database");
const auditoria = require("./auditoria-citas.repository");
async function registrarPago(datos) {
    const pool = await poolPromise;
    const resultado =
        await pool
            .request()
            .input(
                "id_cita",
                sql.Int,
                datos.id_cita
            )
            .input(
                "metodo_pago",
                sql.VarChar(30),
                datos.metodo_pago
            )
            .input(
                "monto",
                sql.Decimal(10, 2),
                datos.monto
            )
            .input(
                "voucher_url",
                sql.VarChar(500),
                datos.voucher_url || null
            )
            .input(
                "estado",
                sql.VarChar(30),
                "PENDIENTE"
            )
            .query(`
                INSERT INTO pagos
                (
                    id_cita,
                    metodo_pago,
                    monto,
                    voucher_url,
                    estado,
                    fecha_pago
                )
                OUTPUT
                    INSERTED.id_pago,
                    INSERTED.id_cita,
                    INSERTED.metodo_pago,
                    INSERTED.monto,
                    INSERTED.voucher_url,
                    INSERTED.estado,
                    INSERTED.fecha_pago
                SELECT c.id_cita, @metodo_pago, @monto, @voucher_url, @estado, SYSDATETIME()
                FROM citas c WITH (UPDLOCK, HOLDLOCK)
                WHERE c.id_cita = @id_cita AND c.estado = 'PENDIENTE'
                    AND NOT EXISTS (
                        SELECT 1 FROM pagos p WITH (UPDLOCK, HOLDLOCK)
                        WHERE p.id_cita = c.id_cita AND p.estado IN ('PENDIENTE', 'APROBADO')
                    );
            `);
    return resultado.recordset[0];
}
async function obtenerPagosPendientes() {
    const pool =
        await poolPromise;
    const resultado =
        await pool
            .request()
            .query(`
                SELECT
                    p.id_pago,
                    p.id_cita,
                    p.metodo_pago,
                    p.monto,
                    p.voucher_url,
                    p.estado,
                    p.fecha_pago,
                    p.fecha_validacion,
                    p.usuario_validador,
                    p.observacion,
                    c.fecha,
                    c.hora_inicio,
                    c.estado AS estado_cita,
                    cl.id_cliente,
                    cl.dni,
                    cl.nombres,
                    cl.apellidos,
                    cl.telefono,
                    cl.email
                FROM pagos p
                INNER JOIN citas c
                    ON p.id_cita = c.id_cita
                INNER JOIN clientes cl
                    ON c.id_cliente = cl.id_cliente
                WHERE
                    p.estado = 'PENDIENTE'
                ORDER BY
                    p.fecha_pago DESC;
            `);
    return resultado.recordset;
}
async function aprobarPago(idPago, usuarioValidador) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    
    try {
        await transaction.begin();
        const { recordset } = await transaction.request().input("id_pago", sql.Int, idPago).query(`
            SELECT c.id_cita FROM dbo.citas c WITH (UPDLOCK, HOLDLOCK)
            JOIN dbo.pagos p ON p.id_cita=c.id_cita
            WHERE p.id_pago=@id_pago AND p.estado='PENDIENTE' AND c.estado='PENDIENTE';`);
        if (!recordset.length) {
            await transaction.commit();
            return undefined;
        }

        // 1. Aprobar el pago
        const resultadoPago = await transaction
            .request()
            .input("id_pago", sql.Int, idPago)
            .input("usuario_validador", sql.Int, usuarioValidador)
            .query(`
                UPDATE pagos
                SET
                    estado = 'APROBADO',
                    fecha_validacion = SYSDATETIME(),
                    usuario_validador = @usuario_validador
                OUTPUT 
                    INSERTED.id_pago,
                    INSERTED.id_cita,
                    INSERTED.metodo_pago,
                    INSERTED.monto,
                    INSERTED.voucher_url,
                    INSERTED.estado,
                    INSERTED.fecha_pago,
                    INSERTED.fecha_validacion,
                    INSERTED.usuario_validador,
                    INSERTED.observacion
                WHERE
                    id_pago = @id_pago
                    AND estado = 'PENDIENTE';
            `);

        const pago = resultadoPago.recordset[0];

        // 2. Actualizar el estado de la cita a CONFIRMADA
        if (pago) {
            await transaction
                .request()
                .input("id_cita", sql.Int, pago.id_cita)
                .input("nuevo_estado", sql.VarChar(30), "CONFIRMADA")
                .query(`
                    UPDATE citas
                    SET estado = @nuevo_estado
                    WHERE id_cita = @id_cita;
                `);
            await auditoria.registrar(transaction, { operacion: "aprobar_adelanto", cita: pago.id_cita,
                actor: usuarioValidador, tipo: "equipo", origen: "administracion", antes: "PENDIENTE", despues: "CONFIRMADA" });
        }

        await transaction.commit();
        return pago;
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}
async function rechazarPago(
    idPago,
    usuarioValidador,
    observacion
) {
    const pool =
        await poolPromise;
    const resultado =
        await pool
            .request()
            .input(
                "id_pago",
                sql.Int,
                idPago
            )
            .input(
                "usuario_validador",
                sql.Int,
                usuarioValidador
            )
            .input(
                "observacion",
                sql.VarChar(500),
                observacion
            )
            .query(`
                UPDATE pagos
                SET
                    estado = 'RECHAZADO',
                    fecha_validacion = SYSDATETIME(),
                    usuario_validador = @usuario_validador,
                    observacion = @observacion
                WHERE
                    id_pago = @id_pago
                    AND estado = 'PENDIENTE';
                SELECT
                    id_pago,
                    id_cita,
                    metodo_pago,
                    monto,
                    voucher_url,
                    estado,
                    fecha_pago,
                    fecha_validacion,
                    usuario_validador,
                    observacion
                FROM pagos
                WHERE
                    id_pago = @id_pago;
            `);
    return resultado.recordset[0];
}
// Agregar esta función al final de pagos.repository.js
async function registrarPagoAprobadoDirecto(datos) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);

    try {
        await transaction.begin();

        const resultadoPago = await transaction
            .request()
            .input("id_cita", sql.Int, datos.id_cita)
            .input("metodo_pago", sql.VarChar(30), datos.metodo_pago)
            .input("monto", sql.Decimal(10, 2), datos.monto)
            .input("usuario_validador", sql.Int, datos.usuario_validador || 1)
            .query(`
                INSERT INTO pagos
                (
                    id_cita,
                    metodo_pago,
                    monto,
                    estado,
                    fecha_pago,
                    fecha_validacion,
                    usuario_validador
                )
                OUTPUT 
                    INSERTED.id_pago,
                    INSERTED.id_cita,
                    INSERTED.monto,
                    INSERTED.estado
                VALUES
                (
                    @id_cita,
                    @metodo_pago,
                    @monto,
                    'APROBADO',
                    SYSDATETIME(),
                    SYSDATETIME(),
                    @usuario_validador
                );
            `);

        await transaction.commit();
        return resultadoPago.recordset[0];
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}
module.exports = {
    registrarPago,
    obtenerPagosPendientes,
    aprobarPago,
    rechazarPago,
    registrarPagoAprobadoDirecto
};
