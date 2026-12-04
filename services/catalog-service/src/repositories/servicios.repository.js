const {
    sql,
    poolPromise
} = require("../config/database");
async function obtenerServicios(incluirInactivos = false) {
    const pool = await poolPromise;
    const resultado = await pool.request().input("incluir_inactivos", sql.Bit, incluirInactivos).query(`
        SELECT
            id_servicio,
            nombre,
            descripcion,
            precio,
            duracion_minutos,
            imagen_url,
            estado
        FROM servicios
        WHERE estado = 1 OR @incluir_inactivos = 1
        ORDER BY nombre;
    `);
    return resultado.recordset;
}
async function crearServicio(datos) {

    const pool = await poolPromise;

    const resultado = await pool
        .request()

        .input(
            "nombre",
            sql.VarChar(150),
            datos.nombre
        )

        .input(
            "descripcion",
            sql.VarChar(500),
            datos.descripcion || null
        )

        .input(
            "precio",
            sql.Decimal(10, 2),
            datos.precio
        )

        .input(
            "duracion_minutos",
            sql.Int,
            datos.duracion_minutos
        )

        .input(
            "imagen_url",
            sql.VarChar(500),
            datos.imagen_url || null
        )

        .query(`
            INSERT INTO servicios
            (
                nombre,
                descripcion,
                precio,
                duracion_minutos,
                imagen_url,
                estado,
                fecha_registro
            )

            OUTPUT
                INSERTED.id_servicio,
                INSERTED.nombre,
                INSERTED.descripcion,
                INSERTED.precio,
                INSERTED.duracion_minutos,
                INSERTED.imagen_url,
                INSERTED.estado,
                INSERTED.fecha_registro

            VALUES
            (
                @nombre,
                @descripcion,
                @precio,
                @duracion_minutos,
                @imagen_url,
                1,
                SYSDATETIME()
            );
        `);

    return resultado.recordset[0];
}
async function actualizarServicio(id_servicio, datos) {

    const pool = await poolPromise;

    const resultado = await pool
        .request()

        .input(
            "id_servicio",
            sql.Int,
            id_servicio
        )

        .input(
            "nombre",
            sql.VarChar(150),
            datos.nombre
        )

        .input(
            "descripcion",
            sql.VarChar(500),
            datos.descripcion || null
        )

        .input(
            "precio",
            sql.Decimal(10, 2),
            datos.precio
        )

        .input(
            "duracion_minutos",
            sql.Int,
            datos.duracion_minutos
        )

        .input(
            "imagen_url",
            sql.VarChar(500),
            datos.imagen_url || null
        )

        .query(`
            UPDATE servicios
            SET
                nombre = @nombre,
                descripcion = @descripcion,
                precio = @precio,
                duracion_minutos = @duracion_minutos,
                imagen_url = @imagen_url
            OUTPUT
                INSERTED.id_servicio,
                INSERTED.nombre,
                INSERTED.descripcion,
                INSERTED.precio,
                INSERTED.duracion_minutos,
                INSERTED.imagen_url,
                INSERTED.estado,
                INSERTED.fecha_registro
            WHERE id_servicio = @id_servicio;
        `);

    return resultado.recordset[0];
}
async function desactivarServicio(id_servicio) {

    const pool = await poolPromise;

    const resultado = await pool
        .request()

        .input(
            "id_servicio",
            sql.Int,
            id_servicio
        )

        .query(`
            UPDATE servicios
            SET estado = 0
            OUTPUT
                INSERTED.id_servicio,
                INSERTED.nombre,
                INSERTED.estado
            WHERE id_servicio = @id_servicio;
        `);

    return resultado.recordset[0];
}
module.exports = {
    obtenerServicios,
    crearServicio,
    actualizarServicio,
    desactivarServicio
};
