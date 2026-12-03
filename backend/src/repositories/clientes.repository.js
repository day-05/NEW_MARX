const {
    sql,
    poolPromise
} = require("../config/database");
async function obtenerClientePorDni(dni) {
    const pool = await poolPromise;
    const resultado = await pool
        .request()
        .input("dni", sql.Char(8), dni)
        .query(`
            SELECT
                id_cliente,
                id_usuario,
                dni,
                nombres,
                apellidos,
                telefono,
                email,
                direccion,
                fecha_registro
            FROM clientes
            WHERE dni = @dni;
        `);
    return resultado.recordset[0] || null;
}
async function crearCliente(datos) {
    const pool = await poolPromise;
    const resultado = await pool
        .request()
        .input(
            "dni",
            sql.Char(8),
            datos.dni
        )
        .input(
            "nombres",
            sql.VarChar(100),
            datos.nombres
        )
        .input(
            "apellidos",
            sql.VarChar(100),
            datos.apellidos
        )
        .input(
            "telefono",
            sql.VarChar(20),
            datos.telefono
        )
        .input(
            "email",
            sql.VarChar(150),
            datos.email
        )
        .input(
            "direccion",
            sql.VarChar(200),
            datos.direccion
        )
        .query(`
            INSERT INTO clientes
            (
                dni,
                nombres,
                apellidos,
                telefono,
                email,
                direccion,
                fecha_registro
            )
            OUTPUT
                INSERTED.id_cliente,
                INSERTED.dni,
                INSERTED.nombres,
                INSERTED.apellidos,
                INSERTED.telefono,
                INSERTED.email,
                INSERTED.direccion,
                INSERTED.fecha_registro
            VALUES
            (
                @dni,
                @nombres,
                @apellidos,
                @telefono,
                @email,
                @direccion,
                SYSDATETIME()
            );
        `);
    return resultado.recordset[0];
}
module.exports = {
    obtenerClientePorDni,
    crearCliente
};