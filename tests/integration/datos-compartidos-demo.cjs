const assert = require('node:assert/strict');
const { sql, poolPromise } = require('../../backend/src/config/database');

async function main() {
    assert.equal(process.env.DB_PORT, '14330', 'Se requiere la base demo aislada.');
    const pool = await poolPromise;
    try {
        const { recordset: [r] } = await pool.request().query(`
            SELECT DB_NAME() AS base,
              (SELECT COUNT(*) FROM dbo.clientes WHERE email LIKE 'demo-compartida-%@example.test') AS clientes,
              (SELECT COUNT(*) FROM dbo.citas WHERE observaciones LIKE 'DEMO-COMPARTIDA-v1:%') AS citas,
              (SELECT COUNT(*) FROM dbo.cita_detalle d JOIN dbo.citas c ON c.id_cita=d.id_cita
                 JOIN dbo.servicios s ON s.id_servicio=d.id_servicio
                 WHERE c.observaciones LIKE 'DEMO-COMPARTIDA-v1:%' AND d.cantidad=1
                   AND d.precio_unitario=s.precio AND s.modalidad_precio='FIJO') AS detalles;
        `);
        assert.equal(r.base, 'YulisaSpaDB');
        assert.equal(r.clientes, 24);
        assert.equal(r.citas, 24);
        assert.equal(r.detalles, 24);
        const { recordset: [problemas] } = await pool.request().query(`
            SELECT (SELECT COUNT(*) FROM dbo.citas c WHERE c.observaciones LIKE 'DEMO-COMPARTIDA-v1:%'
                AND (c.estado<>'PENDIENTE' OR c.id_trabajador IS NOT NULL OR c.fecha<CAST(DATEADD(hour,-5,SYSUTCDATETIME()) AS date))) AS estados,
                (SELECT COUNT(*) FROM dbo.citas a JOIN dbo.citas b ON a.id_cita<b.id_cita AND a.fecha=b.fecha
                  AND a.hora_inicio<b.hora_fin AND a.hora_fin>b.hora_inicio
                  WHERE a.observaciones LIKE 'DEMO-COMPARTIDA-v1:%' AND b.estado IN ('PENDIENTE','CONFIRMADA')) AS cruces;
        `);
        assert.deepEqual(problemas, { estados: 0, cruces: 0 });
        const base = process.env.YULISA_QA_URL || 'http://127.0.0.1:3090';
        assert.equal((await fetch(base + '/api/citas')).status, 401);
        if (process.env.YULISA_DEMO_ADMIN_EMAIL && process.env.YULISA_DEMO_ADMIN_PASSWORD) {
            const acceso = await fetch(base + '/api/usuarios/login', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: process.env.YULISA_DEMO_ADMIN_EMAIL,
                    password: process.env.YULISA_DEMO_ADMIN_PASSWORD })
            });
            assert.equal(acceso.status, 200);
            const { token } = await acceso.json();
            const citas = await fetch(base + '/api/citas', { headers: { Authorization: `Bearer ${token}` } });
            assert.equal(citas.status, 200);
            assert.equal((await citas.json()).datos.filter(c => c.observaciones?.startsWith('DEMO-COMPARTIDA-v1:')).length, 24);
        }
        console.log('24 clientes y 24 solicitudes ficticias coherentes; sin cruces ni confirmaciones.');
    } finally { await sql.close(); }
}
main().catch(e => { console.error(e.message); process.exitCode=1; });
