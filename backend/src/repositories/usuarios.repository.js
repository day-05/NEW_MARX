const { sql, poolPromise } = require("../config/database");

// ======================================================
// OBTENER TODOS LOS USUARIOS
// ======================================================
async function obtenerUsuarios() {
    const pool = await poolPromise;

    const resultado = await pool.request().query(`
        SELECT
            u.id_usuario,
            u.id_rol,
            r.nombre AS rol,
            u.email,
            u.proveedor_login,
            u.estado,
            u.fecha_registro,

            t.id_trabajador,
            t.dni,
            t.nombres,
            t.apellidos,
            t.telefono,
            t.especialidad,
            t.estado AS estado_trabajador

        FROM usuarios u
        INNER JOIN roles r
            ON u.id_rol = r.id_rol

        LEFT JOIN trabajadores t
            ON u.id_usuario = t.id_usuario

        ORDER BY u.id_usuario
    `);

    return resultado.recordset;
}


// ======================================================
// OBTENER USUARIO POR ID
// ======================================================
async function obtenerUsuarioPorId(idUsuario) {
    const pool = await poolPromise;

    const resultado = await pool.request()
        .input("id_usuario", sql.Int, idUsuario)
        .query(`
            SELECT
                u.id_usuario,
                u.id_rol,
                r.nombre AS rol,
                u.email,
                u.proveedor_login,
                u.estado,
                u.fecha_registro,

                t.id_trabajador,
                t.dni,
                t.nombres,
                t.apellidos,
                t.telefono,
                t.especialidad,
                t.estado AS estado_trabajador

            FROM usuarios u
            INNER JOIN roles r
                ON u.id_rol = r.id_rol

            LEFT JOIN trabajadores t
                ON u.id_usuario = t.id_usuario

            WHERE u.id_usuario = @id_usuario
        `);

    return resultado.recordset[0];
}


// ======================================================
// BUSCAR USUARIO POR EMAIL
// ======================================================
async function obtenerUsuarioPorEmail(email) {
    const pool = await poolPromise;

    const resultado = await pool.request()
        .input("email", sql.VarChar(150), email)
        .query(`
            SELECT
                u.id_usuario,
                u.id_rol,
                r.nombre AS rol,
                u.email,
                u.password_hash,
                u.proveedor_login,
                u.google_id,
                u.estado,
                u.fecha_registro,

                t.id_trabajador,
                t.dni,
                t.nombres,
                t.apellidos,
                t.telefono,
                t.especialidad,
                t.estado AS estado_trabajador

            FROM usuarios u
            INNER JOIN roles r
                ON u.id_rol = r.id_rol

            LEFT JOIN trabajadores t
                ON u.id_usuario = t.id_usuario

            WHERE u.email = @email
        `);

    return resultado.recordset[0];
}


// ======================================================
// ACTUALIZAR PASSWORD
// ======================================================
async function actualizarPassword(idUsuario, passwordHash) {
    const pool = await poolPromise;

    await pool.request()
        .input("id_usuario", sql.Int, idUsuario)
        .input("password_hash", sql.VarChar(255), passwordHash)
        .query(`
            UPDATE usuarios
            SET password_hash = @password_hash
            WHERE id_usuario = @id_usuario
        `);
}


module.exports = {
    obtenerUsuarios,
    obtenerUsuarioPorId,
    obtenerUsuarioPorEmail,
    actualizarPassword
};