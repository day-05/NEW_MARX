const { sql, poolPromise } = require("../config/database");

async function registrar(conexion, evento) {
    const fuente = conexion || await poolPromise;
    await fuente.request()
        .input("operacion", sql.VarChar(24), evento.operacion)
        .input("cita", sql.Int, evento.cita ?? null)
        .input("actor", sql.Int, evento.actor)
        .input("tipo", sql.VarChar(12), evento.tipo)
        .input("origen", sql.VarChar(18), evento.origen)
        .input("antes", sql.VarChar(30), evento.antes ?? null)
        .input("despues", sql.VarChar(30), evento.despues ?? null)
        .input("resultado", sql.VarChar(16), evento.resultado || "aplicado")
        .query(`INSERT dbo.auditoria_citas (operacion,id_cita,id_actor,tipo_actor,origen,estado_anterior,estado_posterior,resultado)
            VALUES (@operacion,@cita,@actor,@tipo,@origen,@antes,@despues,@resultado);`);
}

async function historial(idCita) {
    const pool = await poolPromise;
    const { recordset } = await pool.request().input("cita", sql.Int, idCita).query(`
        SELECT TOP (100) id_evento,operacion,fecha_utc,id_cita,id_actor,tipo_actor,origen,estado_anterior,estado_posterior,resultado
        FROM dbo.auditoria_citas WHERE id_cita=@cita ORDER BY id_evento DESC;`);
    return recordset;
}

module.exports = { registrar, historial };
