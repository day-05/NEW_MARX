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
    const valor = (clave) => anterior?.match(new RegExp(`^${clave}=([^\r\n]+)$`, "m"))?.[1];
    const existente = valor("YULISA_DEMO_LOGIN_PASSWORD");
    if (anterior !== null && !existente && !(valor("YULISA_DEMO_ADMIN_PASSWORD") && valor("YULISA_DEMO_WORKER_PASSWORD")))
        throw new Error("El archivo QA existente no tiene el formato de esta instalación.");
    const password = existente || (anterior === null ? "Aa9" + randomBytes(20).toString("hex") : null);
    const cuentas = [
        { id: 1, rol: 1, email: valor("YULISA_DEMO_ADMIN_EMAIL") || "admin@example.test",
            password: valor("YULISA_DEMO_ADMIN_PASSWORD") || password },
        { id: 2, rol: 2, email: valor("YULISA_DEMO_WORKER_EMAIL") || "trabajadora@example.test",
            password: valor("YULISA_DEMO_WORKER_PASSWORD") || password }
    ];
    if (cuentas.some(c => !c.password || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) || cuentas[0].email === cuentas[1].email)
        throw new Error("Cuentas de demostración inválidas.");
    const pool = await poolPromise;
    try {
        await pool.request().query(`
            SET XACT_ABORT ON;
            IF DB_NAME() <> N'YulisaSpaDB'
                OR NOT EXISTS (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero = N'Entorno de desarrollo')
                OR NOT EXISTS (SELECT 1 FROM dbo.clientes WHERE email='clienta@example.test' AND dni='00000002')
                THROW 51000, N'La base no es la demostración aislada.', 1;
        `);
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            for (const cuenta of cuentas) {
                const hash = await bcrypt.hash(cuenta.password, 12);
                const resultado = await new sql.Request(tx)
                    .input("id", sql.Int, cuenta.id).input("rol", sql.Int, cuenta.rol)
                    .input("email", sql.VarChar(150), cuenta.email).input("hash", sql.VarChar(255), hash)
                    .query(`UPDATE dbo.usuarios SET email=@email, password_hash=@hash
                        WHERE id_usuario=@id AND id_rol=@rol AND proveedor_login='LOCAL' AND estado=1;`);
                if (resultado.rowsAffected[0] !== 1) throw new Error("No se encontró la cuenta ficticia esperada.");
            }
            await tx.commit();
        } catch (error) {
            await tx.rollback();
            throw error;
        }
        if (anterior === null) await fs.writeFile(archivo, "YULISA_DEMO_LOGIN_PASSWORD=" + password + "\n", { flag: "wx", mode: 0o600 });
        console.log("2 cuentas ficticias listas. Las claves son locales y se guardaron en .env.qa.");
    } finally {
        await pool?.close();
    }
}

main().catch((error) => {
    console.error(error.code || error.message);
    process.exitCode = 1;
});
