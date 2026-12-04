const path = require("node:path");
const fs = require("node:fs/promises");
const { randomBytes } = require("node:crypto");
const bcrypt = require("../backend/node_modules/bcryptjs");

async function main() {
    if (process.env.DB_SERVER !== "127.0.0.1" || process.env.DB_PORT !== "14330" || process.env.DB_DATABASE !== "YulisaSpaDB") {
        throw new Error("La configuración debe apuntar a la instancia Docker demo en 127.0.0.1:14330.");
    }
    const { sql, poolPromise } = require("../backend/src/config/database");
    const archivo = path.join(__dirname, "../.env.qa");
    const anterior = await fs.readFile(archivo, "utf8").catch((error) => {
        if (error.code === "ENOENT") return null;
        throw error;
    });
    const existente = anterior?.match(/^YULISA_DEMO_LOGIN_PASSWORD=(Aa9[A-Za-z0-9]{40})$/m)?.[1];
    if (anterior !== null && !existente) throw new Error("El archivo QA existente no tiene el formato de esta instalación.");
    const password = existente || "Aa9" + randomBytes(20).toString("hex");
    const hash = await bcrypt.hash(password, 12);
    const pool = await poolPromise;
    try {
        const { recordset } = await pool.request().input("hash", sql.VarChar(255), hash).query(`
            SET XACT_ABORT ON;
            IF DB_NAME() <> N'YulisaSpaDB'
                OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero = N'Entorno de desarrollo')
                OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email='clienta@example.test' AND dni='00000002')
                THROW 51000, N'La base no es la demostración aislada.', 1;
            BEGIN TRANSACTION;
            IF (SELECT COUNT(*) FROM dbo.usuarios WHERE email IN ('admin@example.test','trabajadora@example.test')) <> 2
                THROW 51001, N'No se encontraron las dos cuentas ficticias esperadas.', 1;
            UPDATE dbo.usuarios SET password_hash=@hash WHERE email IN ('admin@example.test','trabajadora@example.test');
            SELECT @@ROWCOUNT AS cuentas;
            COMMIT;
        `);
        if (!existente) await fs.writeFile(archivo, "YULISA_DEMO_LOGIN_PASSWORD=" + password + "\n", { flag: "wx", mode: 0o600 });
        console.log(recordset[0].cuentas + " cuentas ficticias listas. La clave es local y se guardó en .env.qa.");
    } finally {
        await pool?.close();
    }
}

main().catch((error) => {
    console.error(error.code || error.message);
    process.exitCode = 1;
});
