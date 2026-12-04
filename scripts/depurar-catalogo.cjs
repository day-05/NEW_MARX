const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { poolPromise } = require('../backend/src/config/database');

async function main() {
    if (process.env.DB_PORT !== '14330' || process.env.DB_DATABASE !== 'YulisaSpaDB') {
        throw Error('Se requiere la instancia demo en 14330.');
    }
    const pool = await poolPromise;
    try {
        await pool.request().batch(await readFile(path.join(__dirname, '../database/scripts/depurar-catalogo-demo.sql'), 'utf8'));
        const datos = await pool.request().query('SELECT id_servicio, nombre, precio, duracion_minutos FROM dbo.servicios WHERE estado=1');
        console.log(datos.recordset);
    } finally {
        await pool.close();
    }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
