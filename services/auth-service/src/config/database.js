const sql = require("mssql");
const { registrar } = require("../utils/logger");

const configuracion = {
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT) || 1433,
    options: { encrypt: false, trustServerCertificate: true }
};

const poolPromise = sql.connect(configuracion)
    .then((pool) => {
        registrar("info", "Conexion a SQL establecida", { servidor: configuracion.server, base: configuracion.database });
        return pool;
    })
    .catch((error) => {
        registrar("error", "No se pudo conectar a SQL", { codigo: error.code || error.name });
        throw error;
    });

module.exports = { sql, poolPromise };
