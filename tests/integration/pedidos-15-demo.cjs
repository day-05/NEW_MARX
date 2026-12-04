const assert = require('node:assert/strict');
const { sql, poolPromise } = require('../../backend/src/config/database');

async function main() {
    assert.equal(process.env.DB_PORT, '14330');
    const pool = await poolPromise;
    try {
        const { recordset: [r] } = await pool.request().query(`
            IF DB_NAME()<>N'YulisaSpaDB' OR NOT EXISTS
                (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
                THROW 51000, N'Solo demo.', 1;
            SELECT (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE 'D-C0DE%') originales,
                (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE 'D-C0DF%') adicionales,
                (SELECT COUNT(*) FROM dbo.tienda_pedidos p JOIN dbo.tienda_pedido_detalles d ON d.id_pedido=p.id_pedido
                    WHERE p.numero LIKE 'D-C0DF%' AND p.estado='PENDIENTE_PAGO' AND d.importe=p.total
                    AND NOT EXISTS (SELECT 1 FROM dbo.tienda_pagos v WHERE v.id_pedido=p.id_pedido)) validos,
                (SELECT COUNT(*) FROM dbo.movimientos_inventario m JOIN dbo.tienda_pedidos p ON p.id_pedido=m.id_pedido
                    WHERE p.numero LIKE 'D-C0DF%') movimientos;
        `);
        assert.deepEqual(r, { originales: 12, adicionales: 3, validos: 3, movimientos: 0 });
        if (process.env.YULISA_DEMO_ADMIN_EMAIL && process.env.YULISA_DEMO_ADMIN_PASSWORD) {
            const base = process.env.YULISA_QA_URL || 'http://127.0.0.1:3090';
            const acceso = await fetch(base + '/api/usuarios/login', { method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: process.env.YULISA_DEMO_ADMIN_EMAIL,
                    password: process.env.YULISA_DEMO_ADMIN_PASSWORD }) });
            assert.equal(acceso.status, 200);
            const { token } = await acceso.json();
            const res = await fetch(base + '/api/tienda/gestion/pedidos?modo=demo',
                { headers: { Authorization: 'Bearer ' + token } });
            assert.equal(res.status, 200);
            assert.equal((await res.json()).datos.filter(p => /^D-C0D[EF]/.test(p.numero)).length, 15);
        }
        console.log('15 pedidos D- compartidos visibles; 3 adicionales pendientes, sin pagos ni stock afectado.');
    } finally { await sql.close(); }
}
main().catch(e => { console.error(e.message); process.exitCode=1; });
