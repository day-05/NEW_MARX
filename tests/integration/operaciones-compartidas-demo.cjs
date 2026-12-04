const assert = require('node:assert/strict');
const { sql, poolPromise } = require('../../backend/src/config/database');

async function main() {
    assert.equal(process.env.DB_PORT, '14330');
    const pool = await poolPromise;
    try {
        const { recordset: [r] } = await pool.request().query(`
            SELECT DB_NAME() base,
                (SELECT COUNT(*) FROM dbo.citas WHERE observaciones LIKE 'DEMO-OPERACIONES-v1:%') citas,
                (SELECT COUNT(*) FROM dbo.pagos p JOIN dbo.citas c ON c.id_cita=p.id_cita WHERE c.observaciones LIKE 'DEMO-OPERACIONES-v1:%') pagos,
                (SELECT COUNT(*) FROM dbo.boletas b JOIN dbo.citas c ON c.id_cita=b.id_cita WHERE c.observaciones LIKE 'DEMO-OPERACIONES-v1:%') boletas,
                (SELECT COUNT(*) FROM dbo.tienda_pedidos WHERE numero LIKE 'D-C0DE%') pedidos,
                (SELECT COUNT(*) FROM dbo.tienda_pagos t JOIN dbo.tienda_pedidos p ON p.id_pedido=t.id_pedido WHERE p.numero LIKE 'D-C0DE%') tienda_pagos,
                (SELECT COUNT(*) FROM dbo.tienda_boletas b JOIN dbo.tienda_pedidos p ON p.id_pedido=b.id_pedido WHERE p.numero LIKE 'D-C0DE%') tienda_boletas;
        `);
        assert.equal(r.base, 'YulisaSpaDB');
        assert.deepEqual([r.citas,r.pagos,r.boletas,r.pedidos,r.tienda_pagos,r.tienda_boletas], [20,20,8,12,8,8]);
        const { recordset: [bad] } = await pool.request().query(`
            SELECT
              (SELECT COUNT(*) FROM dbo.citas c JOIN dbo.pagos p ON p.id_cita=c.id_cita
                LEFT JOIN dbo.boletas b ON b.id_cita=c.id_cita
                LEFT JOIN dbo.boleta_detalle d ON d.id_boleta=b.id_boleta
                LEFT JOIN dbo.cita_detalle cd ON cd.id_cita=c.id_cita
                WHERE c.observaciones LIKE 'DEMO-OPERACIONES-v1:%' AND (c.estado NOT IN ('ATENDIDA','CONFIRMADA','PENDIENTE')
                    OR (c.estado='PENDIENTE' AND (p.estado<>'PENDIENTE' OR p.fecha_validacion IS NOT NULL OR b.id_boleta IS NOT NULL))
                    OR (c.estado<>'PENDIENTE' AND p.estado<>'APROBADO')
                    OR p.voucher_url IS NOT NULL OR p.observacion NOT LIKE 'SIMULACION%'
                    OR (c.estado='ATENDIDA' AND (b.numero_boleta NOT LIKE 'DEMO-%' OR b.total<>cd.subtotal
                        OR b.adelanto<>p.monto OR d.subtotal<>cd.subtotal))
                    OR (c.estado='CONFIRMADA' AND b.id_boleta IS NOT NULL))) malas_citas,
              (SELECT COUNT(*) FROM dbo.tienda_pedidos p
                LEFT JOIN dbo.tienda_pedido_detalles d ON d.id_pedido=p.id_pedido
                LEFT JOIN dbo.tienda_pagos v ON v.id_pedido=p.id_pedido
                LEFT JOIN dbo.tienda_boletas b ON b.id_pedido=p.id_pedido
                WHERE p.numero LIKE 'D-C0DE%' AND (d.importe<>p.total
                    OR (p.estado='PAGADO' AND (v.estado<>'APROBADO' OR v.monto<>p.total
                      OR v.observacion NOT LIKE 'SIMULACION%' OR b.total<>p.total OR b.numero_boleta NOT LIKE 'BD-%'))
                    OR (p.estado='PENDIENTE_PAGO' AND (v.id_pago IS NOT NULL OR b.id_boleta IS NOT NULL)))) malos_pedidos,
              (SELECT COUNT(*) FROM dbo.cita_detalle d JOIN dbo.citas c ON c.id_cita=d.id_cita
                WHERE c.observaciones LIKE 'DEMO-OPERACIONES-v1:%') detalles_citas,
              (SELECT COUNT(*) FROM dbo.boleta_detalle d JOIN dbo.boletas b ON b.id_boleta=d.id_boleta
                WHERE b.numero_boleta LIKE 'DEMO-CITA-%') detalles_boleta,
              (SELECT COUNT(*) FROM dbo.tienda_pedido_detalles d JOIN dbo.tienda_pedidos p ON p.id_pedido=d.id_pedido
                WHERE p.numero LIKE 'D-C0DE%') detalles_pedido,
              (SELECT COUNT(*) FROM dbo.movimientos_inventario m JOIN dbo.tienda_pedidos p ON p.id_pedido=m.id_pedido
                WHERE p.numero LIKE 'D-C0DE%') movimientos,
              (SELECT COUNT(*) FROM dbo.citas WHERE observaciones LIKE 'DEMO-COMPARTIDA-v1:%' AND estado<>'PENDIENTE') originales;
        `);
        assert.deepEqual(bad, { malas_citas: 0, malos_pedidos: 0, detalles_citas: 20,
            detalles_boleta: 8, detalles_pedido: 12, movimientos: 0, originales: 0 });
        if (process.env.YULISA_DEMO_ADMIN_EMAIL && process.env.YULISA_DEMO_ADMIN_PASSWORD) {
            const base = process.env.YULISA_QA_URL || 'http://127.0.0.1:3090';
            const login = await fetch(base + '/api/usuarios/login', { method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: process.env.YULISA_DEMO_ADMIN_EMAIL,
                    password: process.env.YULISA_DEMO_ADMIN_PASSWORD }) });
            assert.equal(login.status, 200);
            const { token } = await login.json();
            const get = async (route) => {
                const response = await fetch(base + route, { headers: { Authorization: `Bearer ${token}` } });
                assert.equal(response.status, 200, route);
                return (await response.json()).datos;
            };
            assert.equal((await get('/api/citas')).filter(c => c.observaciones?.startsWith('DEMO-OPERACIONES-v1:')).length, 20);
            assert.equal((await get('/api/boletas')).filter(b => b.numero_boleta?.startsWith('DEMO-CITA-')).length, 8);
            assert.equal((await get('/api/pagos/pendientes')).filter(p => p.observacion?.startsWith('SIMULACION')).length, 4);
            assert.equal((await get('/api/tienda/gestion/pedidos?modo=demo')).filter(p => p.numero.startsWith('D-C0DE')).length, 12);
            const pedido = await get('/api/tienda/gestion/pedidos/D-C0DE000000000001');
            assert.equal(pedido.pagos[0].estado, 'APROBADO');
            assert.equal(pedido.boleta.numero_boleta, 'BD-COMP-V1-01');
            const comprobante = await fetch(base + `/api/tienda/gestion/pedidos/D-C0DE000000000001/pagos/${pedido.pagos[0].id_pago}/comprobante`,
                { headers: { Authorization: `Bearer ${token}` } });
            assert.equal(comprobante.status, 200);
            assert.match(comprobante.headers.get('content-type'), /image\/svg\+xml/);
        }
        console.log('Demo: 20 citas, 20 adelantos (4 pendientes), 8 boletas de citas, 12 pedidos, 8 pagos y 8 boletas de tienda.');
    } finally { await sql.close(); }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
