const { sql, poolPromise } = require("../config/database");

const comunes = {
    nombre: sql.VarChar(150), descripcion: sql.VarChar(500), precio: sql.Decimal(10, 2),
    duracion_minutos: sql.Int, imagen_url: sql.VarChar(500)
};
const precios = {
    modalidad_precio: sql.VarChar(12), precio_desde: sql.Decimal(10, 2), precio_hasta: sql.Decimal(10, 2),
    categoria: sql.NVarChar(80)
};

async function admiteModalidades(pool) {
    const { recordset } = await pool.request().query("SELECT COL_LENGTH('dbo.servicios','modalidad_precio') longitud;");
    return recordset[0].longitud !== null;
}

async function obtenerServicios(incluirInactivos = false) {
    const pool = await poolPromise;
    const nuevas = await admiteModalidades(pool);
    const extras = nuevas ? Object.keys(precios).join(", ") : "'FIJO' AS modalidad_precio, NULL AS precio_desde, NULL AS precio_hasta, NULL AS categoria";
    const { recordset } = await pool.request().input("incluir", sql.Bit, incluirInactivos).query(`
        SELECT id_servicio, nombre, descripcion, precio, duracion_minutos, imagen_url, estado, ${extras}
        FROM dbo.servicios WHERE estado = 1 OR @incluir = 1 ORDER BY nombre, id_servicio;`);
    return recordset;
}

async function guardarServicio(datos, id = null) {
    const pool = await poolPromise;
    const nuevas = await admiteModalidades(pool);
    if (!nuevas && (datos.modalidad_precio !== "FIJO" || datos.categoria)) {
        throw Object.assign(new Error("Las modalidades y categorías requieren la migración del catálogo."), { status: 409 });
    }
    const tipos = nuevas ? { ...comunes, ...precios } : comunes;
    const columnas = Object.keys(tipos);
    const salida = ["id_servicio", ...columnas, "estado", "fecha_registro"].map((c) => "INSERTED." + c).join(", ");
    const peticion = pool.request();
    for (const [campo, tipo] of Object.entries(tipos)) peticion.input(campo, tipo, datos[campo]);
    if (id === null) {
        const { recordset } = await peticion.query(`
            INSERT dbo.servicios (${columnas.join(", ")}, estado, fecha_registro)
            OUTPUT ${salida} VALUES (${columnas.map((c) => "@" + c).join(", ")}, 1, SYSDATETIME());`);
        return recordset[0];
    }
    const { recordset } = await peticion.input("id", sql.Int, id).query(`
        UPDATE dbo.servicios SET ${columnas.map((c) => c + " = @" + c).join(", ")}
        OUTPUT ${salida} WHERE id_servicio=@id;`);
    return recordset[0];
}

async function desactivarServicio(id) {
    const pool = await poolPromise;
    const { recordset } = await pool.request().input("id", sql.Int, id).query(`
        UPDATE dbo.servicios SET estado=0 OUTPUT INSERTED.id_servicio, INSERTED.nombre, INSERTED.estado
        WHERE id_servicio=@id;`);
    return recordset[0];
}

module.exports = { obtenerServicios, guardarServicio, desactivarServicio };
