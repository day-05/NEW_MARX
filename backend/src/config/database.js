const sql = require("mssql");
require("dotenv").config();
const dbConfig = {
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT) || 1433,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};
const poolPromise = sql.connect(dbConfig)
    .then(pool => {
        console.log("¡Conexión exitosa a la base de datos!");
        return pool;
    })
    .catch(err => {
        console.error("Error al conectar a la base de datos:", err);
    });
module.exports = {
    sql,
    poolPromise
};