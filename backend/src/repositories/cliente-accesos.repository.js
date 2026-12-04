const { createHash, randomBytes } = require("node:crypto");
const { sql, poolPromise } = require("../config/database");

const resumen = (codigo) => createHash("sha256").update(codigo).digest();

function normalizarContacto(valor) {
    if (typeof valor !== "string" || valor.length > 150) return null;
    const texto = valor.trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto)) return texto;
    if (!/^\+?[\d\s().-]+$/.test(texto)) return null;
    const digitos = texto.replace(/\D/g, "").replace(/^(?:0051|51)(?=\d{9}$)/, "");
    return /^\d{7,15}$/.test(digitos) ? digitos : null;
}

async function emitir(idCliente, idEmisor) {
    const pool = await poolPromise;
    const codigo = randomBytes(16).toString("base64url");
    const resultado = await pool.request().input("cliente", sql.Int, idCliente).input("emisor", sql.Int, idEmisor)
        .input("hash", sql.Binary(32), resumen(codigo)).query(`
            INSERT dbo.cliente_accesos(codigo_hash,id_cliente,id_emisor,vence_utc)
            SELECT @hash,id_cliente,@emisor,DATEADD(MINUTE,10,SYSUTCDATETIME())
            FROM dbo.clientes WHERE id_cliente=@cliente AND (email IS NOT NULL OR telefono IS NOT NULL);`);
    return resultado.rowsAffected[0] === 1 ? codigo : null;
}

async function canjear(codigo, contacto) {
    if (typeof codigo !== "string" || !/^[A-Za-z0-9_-]{22}$/.test(codigo) || !contacto) return null;
    const pool = await poolPromise;
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
        const hash = resumen(codigo);
        const { recordset: [acceso] } = await tx.request().input("hash", sql.Binary(32), hash).query(`
            SELECT c.id_cliente, c.email, c.telefono
            FROM dbo.cliente_accesos a WITH (UPDLOCK, HOLDLOCK) JOIN dbo.clientes c ON c.id_cliente=a.id_cliente
            WHERE a.codigo_hash=@hash AND a.consumido_utc IS NULL AND a.vence_utc>SYSUTCDATETIME() AND a.intentos<5;`);
        const valido = Boolean(acceso && [acceso.email, acceso.telefono].some(v => normalizarContacto(v) === contacto));
        if (acceso) {
            await tx.request().input("hash", sql.Binary(32), hash).input("valido", sql.Bit, valido).query(`
                UPDATE dbo.cliente_accesos SET intentos=intentos+1,
                    consumido_utc=CASE WHEN @valido=1 THEN SYSUTCDATETIME() ELSE NULL END
                WHERE codigo_hash=@hash;`);
        }
        await tx.commit();
        return valido ? acceso.id_cliente : null;
    } catch (error) {
        await tx.rollback().catch(() => {});
        throw error;
    }
}

module.exports = { emitir, canjear, normalizarContacto };
