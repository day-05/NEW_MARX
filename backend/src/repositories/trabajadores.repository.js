const { sql, poolPromise } = require("../config/database");


/*
====================================================
OBTENER TODOS LOS TRABAJADORES
====================================================
*/

async function obtenerTrabajadores() {

    const pool = await poolPromise;

    const resultado = await pool.request().query(`
        SELECT
            t.id_trabajador,
            t.id_usuario,
            t.dni,
            t.nombres,
            t.apellidos,
            t.telefono,
            t.especialidad,
            t.estado AS estado_trabajador,
            t.fecha_registro,

            u.email,
            u.id_rol,
            u.estado AS estado_usuario,
            u.proveedor_login

        FROM trabajadores t

        INNER JOIN usuarios u
            ON t.id_usuario = u.id_usuario

        ORDER BY
            t.apellidos,
            t.nombres
    `);

    return resultado.recordset;
}


/*
====================================================
OBTENER TRABAJADOR POR ID
====================================================
*/

async function obtenerTrabajadorPorId(idTrabajador) {

    const pool = await poolPromise;

    const resultado = await pool.request()
        .input("id_trabajador", sql.Int, idTrabajador)
        .query(`
            SELECT
                t.id_trabajador,
                t.id_usuario,
                t.dni,
                t.nombres,
                t.apellidos,
                t.telefono,
                t.especialidad,
                t.estado AS estado_trabajador,
                t.fecha_registro,

                u.email,
                u.id_rol,
                u.estado AS estado_usuario,
                u.proveedor_login

            FROM trabajadores t

            INNER JOIN usuarios u
                ON t.id_usuario = u.id_usuario

            WHERE t.id_trabajador = @id_trabajador
        `);

    return resultado.recordset[0] || null;
}


/*
====================================================
CREAR USUARIO + TRABAJADOR
====================================================
*/

async function crearTrabajador(datos) {

    const pool = await poolPromise;

    const transaction = new sql.Transaction(pool);

    try {

        await transaction.begin();


        /*
        --------------------------------------------
        1. CREAR USUARIO
        --------------------------------------------
        */

        const usuarioResultado = await transaction.request()

            .input("id_rol", sql.Int, 2)
            .input("email", sql.VarChar(150), datos.email)
            .input("password_hash", sql.VarChar(255), datos.password_hash)
            .input("proveedor_login", sql.VarChar(20), "LOCAL")
            .query(`
                INSERT INTO usuarios
                (
                    id_rol,
                    email,
                    password_hash,
                    proveedor_login,
                    estado
                )
                OUTPUT INSERTED.id_usuario
                VALUES
                (
                    @id_rol,
                    @email,
                    @password_hash,
                    @proveedor_login,
                    1
                )
            `);

        const idUsuario =
            usuarioResultado.recordset[0].id_usuario;


        /*
        --------------------------------------------
        2. CREAR TRABAJADOR
        --------------------------------------------
        */

        const trabajadorResultado =
            await transaction.request()

                .input("id_usuario", sql.Int, idUsuario)
                .input("dni", sql.Char(8), datos.dni)
                .input("nombres", sql.VarChar(100), datos.nombres)
                .input("apellidos", sql.VarChar(100), datos.apellidos)
                .input("telefono", sql.VarChar(20), datos.telefono || null)
                .input("especialidad", sql.VarChar(100), datos.especialidad || null)
                .query(`
                    INSERT INTO trabajadores
                    (
                        id_usuario,
                        dni,
                        nombres,
                        apellidos,
                        telefono,
                        especialidad,
                        estado
                    )
                    OUTPUT INSERTED.*
                    VALUES
                    (
                        @id_usuario,
                        @dni,
                        @nombres,
                        @apellidos,
                        @telefono,
                        @especialidad,
                        1
                    )
                `);


        await transaction.commit();


        return {
            usuario: {
                id_usuario: idUsuario,
                email: datos.email
            },

            trabajador: trabajadorResultado.recordset[0]
        };

    } catch (error) {

        try {
            await transaction.rollback();
        } catch (rollbackError) {
            console.error(
                "Error al hacer rollback:",
                rollbackError
            );
        }

        throw error;
    }
}


/*
====================================================
EDITAR DATOS DEL TRABAJADOR
====================================================
*/

async function actualizarTrabajador(idTrabajador, datos) {

    const pool = await poolPromise;

    const resultado = await pool.request()

        .input("id_trabajador", sql.Int, idTrabajador)
        .input("dni", sql.Char(8), datos.dni)
        .input("nombres", sql.VarChar(100), datos.nombres)
        .input("apellidos", sql.VarChar(100), datos.apellidos)
        .input("telefono", sql.VarChar(20), datos.telefono || null)
        .input("especialidad", sql.VarChar(100), datos.especialidad || null)

        .query(`
            UPDATE trabajadores

            SET
                dni = @dni,
                nombres = @nombres,
                apellidos = @apellidos,
                telefono = @telefono,
                especialidad = @especialidad

            OUTPUT INSERTED.*

            WHERE id_trabajador = @id_trabajador
        `);

    return resultado.recordset[0] || null;
}


/*
====================================================
CONCEDER ACCESO
====================================================
*/

async function concederAcceso(idTrabajador) {

    const pool = await poolPromise;

    const transaction = new sql.Transaction(pool);

    try {

        await transaction.begin();


        /*
        Activar trabajador
        */

        await transaction.request()

            .input("id_trabajador", sql.Int, idTrabajador)

            .query(`
                UPDATE trabajadores

                SET estado = 1

                WHERE id_trabajador = @id_trabajador
            `);


        /*
        Activar usuario asociado
        */

        await transaction.request()

            .input("id_trabajador", sql.Int, idTrabajador)

            .query(`
                UPDATE usuarios

                SET estado = 1

                WHERE id_usuario = (
                    SELECT id_usuario
                    FROM trabajadores
                    WHERE id_trabajador = @id_trabajador
                )
            `);


        await transaction.commit();

        return true;

    } catch (error) {

        try {
            await transaction.rollback();
        } catch (rollbackError) {
            console.error(
                "Error al hacer rollback:",
                rollbackError
            );
        }

        throw error;
    }
}


/*
====================================================
DENEGAR / REVOCAR ACCESO
====================================================
*/

async function denegarAcceso(idTrabajador) {

    const pool = await poolPromise;

    const transaction = new sql.Transaction(pool);

    try {

        await transaction.begin();


        /*
        Desactivar trabajador
        */

        await transaction.request()

            .input("id_trabajador", sql.Int, idTrabajador)

            .query(`
                UPDATE trabajadores

                SET estado = 0

                WHERE id_trabajador = @id_trabajador
            `);


        /*
        Desactivar usuario asociado
        */

        await transaction.request()

            .input("id_trabajador", sql.Int, idTrabajador)

            .query(`
                UPDATE usuarios

                SET estado = 0

                WHERE id_usuario = (
                    SELECT id_usuario
                    FROM trabajadores
                    WHERE id_trabajador = @id_trabajador
                )
            `);


        await transaction.commit();

        return true;

    } catch (error) {

        try {
            await transaction.rollback();
        } catch (rollbackError) {
            console.error(
                "Error al hacer rollback:",
                rollbackError
            );
        }

        throw error;
    }
}


module.exports = {

    obtenerTrabajadores,
    obtenerTrabajadorPorId,
    crearTrabajador,
    actualizarTrabajador,
    concederAcceso,
    denegarAcceso

};