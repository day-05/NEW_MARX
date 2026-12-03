// Revisa si la importación de tu conexión se llama "../config/db", "../db" o "../database/db"
const {
    sql,
    poolPromise
} = require("../config/database");

class ConfiguracionRepository {
    async obtenerConfiguracion() {
        const pool = await poolPromise;
        const resultado = await pool.request().query("SELECT TOP 1 * FROM configuracion");
        return resultado.recordset[0] || null;
    }

    async actualizarConfiguracion(datos) {
    const pool = await poolPromise;
    const { nombre_salon, logo_url, subtitulo_hero, titulo_hero, descripcion_hero, telefono, email, horario } = datos;

    await pool.request()
        .input("nombre_salon", nombre_salon)
        .input("logo_url", logo_url)
        .input("subtitulo_hero", subtitulo_hero)
        .input("titulo_hero", titulo_hero)
        .input("descripcion_hero", descripcion_hero)
        .input("telefono", telefono)
        .input("email", email)
        .input("horario", horario)
        .query(`
            UPDATE configuracion 
            SET nombre_salon = @nombre_salon,
                logo_url = @logo_url,
                subtitulo_hero = @subtitulo_hero,
                titulo_hero = @titulo_hero,
                descripcion_hero = @descripcion_hero,
                telefono = @telefono,
                email = @email,
                horario = @horario
            WHERE id = 1
        `);
    return true;
}
}

module.exports = new ConfiguracionRepository();