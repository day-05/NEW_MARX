const assert = require('node:assert/strict');
const { sql, poolPromise } = require('../../backend/src/config/database');

async function main() {
    assert.equal(process.env.DB_PORT, '14330', 'Solo la base demo aislada.');
    const pool = await poolPromise;
    try {
        const { recordset: [estado] } = await pool.request().query(`
            IF DB_NAME()<>N'YulisaSpaDB' OR NOT EXISTS
                (SELECT 1 FROM dbo.configuracion WHERE descripcion_hero=N'Entorno de desarrollo')
                THROW 51000, N'Solo en la demo.', 1;
            ;WITH dias AS (SELECT 1 n UNION ALL SELECT n+1 FROM dias WHERE n<30)
            SELECT COUNT(*) dias_con_cita FROM dias d WHERE EXISTS
                (SELECT 1 FROM dbo.citas c WHERE c.fecha=DATEADD(day,d.n,CONVERT(date,DATEADD(hour,-5,SYSUTCDATETIME())))
                    AND c.estado IN ('PENDIENTE','CONFIRMADA','ATENDIDA')) OPTION (MAXRECURSION 30);
        `);
        assert.equal(estado.dias_con_cita, 30, 'Debe existir al menos una cita vigente en cada uno de los próximos 30 días.');
        const { recordset: [nuevas] } = await pool.request().query(`
            SELECT COUNT(*) citas,
                COUNT(DISTINCT fecha) dias,
                SUM(CASE WHEN c.estado='PENDIENTE' AND c.id_trabajador IS NULL AND p.id_pago IS NULL
                    AND b.id_boleta IS NULL AND d.cantidad=1 AND d.precio_unitario=s.precio THEN 0 ELSE 1 END) errores
            FROM dbo.citas c JOIN dbo.cita_detalle d ON d.id_cita=c.id_cita
            JOIN dbo.servicios s ON s.id_servicio=d.id_servicio
            LEFT JOIN dbo.pagos p ON p.id_cita=c.id_cita LEFT JOIN dbo.boletas b ON b.id_cita=c.id_cita
            WHERE c.observaciones LIKE 'DEMO-AGENDA-DIARIA-v1:%';
        `);
        assert.equal(nuevas.errores || 0, 0);
        assert.equal(nuevas.citas, nuevas.dias, 'No debe duplicarse una cita demo por fecha.');
        console.log(`Agenda demo: 30 días consecutivos con citas; ${nuevas.citas} solicitudes diarias adicionales.`);
    } finally { await sql.close(); }
}
main().catch(e => { console.error(e.message); process.exitCode=1; });
