const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { base, salida, conChrome } = require('./chrome.cjs');

async function main() {
    const version = JSON.parse(await readFile(path.join(salida, 'version-ejecutada.json'), 'utf8'));
    const bitacora = JSON.parse(await readFile(path.join(salida, 'auditoria-cita.json'), 'utf8'));
    const login = await fetch(base + '/api/usuarios/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: (process.env.YULISA_DEMO_ADMIN_EMAIL || 'admin@example.test'), password: (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD) })
    });
    assert.equal(login.status, 200);
    const { token } = await login.json();
    const lectura = await fetch(base + '/api/citas/' + bitacora.idCita + '/auditoria', { headers: { Authorization: 'Bearer ' + token } });
    assert.equal(lectura.status, 200);
    const { datos } = await lectura.json();
    assert.deepEqual(datos, bitacora.eventos);
    await conChrome(async ({ js, captura, ancho, cdp }) => {
        await ancho(1440, 1000);
        await cdp('Page.navigate', { url: 'about:blank' });
        async function mostrar(titulo, contenido, nombre) {
            await js(`(() => {
                document.body.replaceChildren();
                document.body.style.cssText='font:18px system-ui;padding:30px;color:#20170f;background:#fffaf3';
                const titulo=document.createElement('h1'); titulo.textContent=${JSON.stringify(titulo)};
                const nota=document.createElement('p'); nota.textContent='Informe técnico generado con resultados de comprobaciones reales de la demo.';
                const detalle=document.createElement('pre'); detalle.style.cssText='white-space:pre-wrap;font:16px monospace';
                detalle.textContent=${JSON.stringify(typeof contenido === 'string' ? contenido : JSON.stringify(contenido, null, 2))};
                document.body.append(titulo,nota,detalle);
            })()`);
            await captura(nombre + '.png');
        }
        await mostrar('Contenedores de la demo verificada', version.fecha_utc + '\n\n' +
            version.contenedores.map(c => `${c.Service.padEnd(20)} ${c.Health.padEnd(12)} ${c.State}`).join('\n'), 'diagnostico-contenedores');
        await mostrar('Gateway y versión ejecutada', `Revisión ${version.revision}\nJavaScript HTTP idéntico ${version.javascript_http_identico}\n\n` +
            version.archivos.map(c => `${c.servicio.padEnd(20)} coincide=${c.coincide}  ${c.archivo}`).join('\n'), 'diagnostico-version');
        await mostrar('Auditoría consultada con autorización', { id_cita: bitacora.idCita, eventos: datos }, 'diagnostico-auditoria');
        const permisos = await readFile(path.join(salida, 'permisos-sql.txt'), 'utf8');
        await mostrar('Permisos SQL por dominio', permisos, 'diagnostico-permisos');
        const rutas = JSON.parse(await readFile('docs/evidencias-ia/actualizacion-2026-12-04/servicios-clientes-agenda.json', 'utf8'));
        await mostrar('Enrutamiento verificado por gateway', rutas, 'diagnostico-enrutamiento');
        const latencia = JSON.parse(await readFile('docs/evidencias-ia/actualizacion-2026-12-04/latencia-lia.json', 'utf8'));
        await mostrar('Rendimiento del bloque de actualización, sin carga concurrente', latencia, 'diagnostico-rendimiento');
    });
    console.log('Seis capturas técnicas con sus fuentes reales, incluida la muestra histórica de latencia.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
