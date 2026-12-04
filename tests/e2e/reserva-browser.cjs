const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomInt, randomUUID } = require("node:crypto");
const { conChrome, salida } = require("./chrome.cjs");
const { poolPromise, sql } = require("../../backend/src/config/database");
const limpiarVoucherDemo = require("../../backend/tests/limpiar-voucher-demo.cjs");

const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jO2QAAAAASUVORK5CYII=";
const email = "qa-" + randomUUID() + "@example.test";
const dni = String(randomInt(92000000, 93000000));

async function main() {
    assert.equal(process.env.DB_PORT, "14330", "La prueba requiere SQL Server demo.");
    const pool = await poolPromise;
    const config = await pool.request().query("SELECT DB_NAME() AS base, descripcion_hero AS marca FROM configuracion;");
    assert.deepEqual(config.recordset[0], { base: "YulisaSpaDB", marca: "Entorno de desarrollo" });
    const consultar = () => pool.request().input("email", sql.VarChar(150), email).query(`
        SELECT c.id_cita, c.id_trabajador, c.estado, p.estado AS pago, d.precio_unitario, b.id_boleta
        FROM clientes cl JOIN citas c ON c.id_cliente=cl.id_cliente
        JOIN pagos p ON p.id_cita=c.id_cita JOIN cita_detalle d ON d.id_cita=c.id_cita
        LEFT JOIN boletas b ON b.id_cita=c.id_cita WHERE cl.email=@email;`);
    try {
        await conChrome(async ({ ancho, ir, js, click, llenar, hasta, captura, aceptarDialogos }) => {
            await ancho(390, 844);
            await ir("/index.html");
            await click("#lia-boton");
            await llenar("#lia-entrada", "Quiero reservar manicure clásica el 14/01/2030 a las 10:00.");
            await click("#lia-formulario button[type=submit]");
            await click("#lia-mensajes a[href^=reservar]");
            await hasta("location.pathname === '/reservar.html' && document.querySelector('#total-reserva')?.textContent === '30.00'");
            await llenar("#dni", dni);
            await click("#btn-buscar-dni");
            await llenar("#nombre", "Prueba");
            await llenar("#apellido", "Navegador");
            await llenar("#correo", email);
            await click("#acepto-terminos");
            const adjuntar = (datos, tipo) => js(`(() => {
                const bytes = Uint8Array.from(atob(${JSON.stringify(datos)}), c => c.charCodeAt(0));
                const imagen = new File([bytes], "comprobante-qa", {type:${JSON.stringify(tipo)}});
                const transferencia = new DataTransfer();
                transferencia.items.add(imagen);
                const campo = document.querySelector("#voucher");
                campo.files = transferencia.files;
                campo.dispatchEvent(new Event("change", {bubbles:true}));
            })()`);
            await adjuntar("cWE=", "text/plain");
            assert.ok(await js("document.querySelector('#voucher').validity.customError"));
            await adjuntar(png, "image/png");
            assert.ok(await js("document.querySelector('#voucher').checkValidity()"));
            await click("#btn-solicitar");
            await hasta("document.querySelector('#estado-solicitud').textContent.includes('Revisa el resumen')");
            await click("#btn-solicitar");
            await hasta("document.querySelector('#estado-solicitud').textContent.includes('Solicitud registrada.')");
            await captura("reserva-enviada-demo.png");
            const [reserva] = (await consultar()).recordset;
            assert.equal(reserva.estado, "PENDIENTE");
            assert.equal(reserva.pago, "PENDIENTE");
            assert.equal(reserva.precio_unitario, 30);

            const password = (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD);
            assert.ok(password, "Define YULISA_DEMO_LOGIN_PASSWORD.");
            async function entrar(email, ruta) {
                await ir("/login.html");
                await llenar("#email", email);
                await llenar("#password", email === (process.env.YULISA_DEMO_WORKER_EMAIL || "trabajadora@example.test")
                    ? (process.env.YULISA_DEMO_WORKER_PASSWORD || password) : password);
                await click("#btn-login");
                await hasta(`location.pathname === ${JSON.stringify(ruta)} && !!document.querySelector('.eq-lateral')`);
            }
            await ancho(1366, 768);
            await entrar((process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"), "/admin.html");
            await ir("/pagos.html");
            await hasta("document.querySelector('#lista-pagos').textContent.includes('PRUEBA NAVEGADOR')");
            await js(`Array.from(document.querySelectorAll('#lista-pagos article'))
                .find(e=>e.querySelector('p').textContent.startsWith(${JSON.stringify(`Cita ${reserva.id_cita} ·`)}))
                .setAttribute('data-qa-pago','')`);
            await click("[data-qa-pago] [data-voucher]");
            await hasta("document.querySelector('#detalle-pago img')?.naturalWidth > 0");
            await click("#dialogo-pago header form button, #dialogo-pago .eq-flex form button");
            await click("[data-qa-pago] [data-aprobar]");
            await click("#detalle-pago form button[type=submit]");
            await hasta("!document.querySelector('#dialogo-pago').open && !document.querySelector('[data-qa-pago]')");
            assert.equal((await consultar()).recordset[0].estado, "CONFIRMADA");
            await ir("/admin-citas.html");
            await click('#vistas-agenda [data-vista="todas"]');
            await hasta("document.querySelector('#lista-citas').textContent.includes('PRUEBA NAVEGADOR')");
            await js("Array.from(document.querySelectorAll('#lista-citas tr')).find(e=>e.textContent.includes('PRUEBA NAVEGADOR')).setAttribute('data-qa-cita','')");
            await click("[data-qa-cita] button");
            await hasta("document.querySelector('#contenido-detalle-cita select')?.options.length > 1");
            await llenar("#contenido-detalle-cita [name=fecha]", "2030-01-15");
            await llenar("#contenido-detalle-cita [name=hora]", "10:30");
            await click('#contenido-detalle-cita button[value="reprogramar"]');
            await hasta("!document.querySelector('#detalle-cita').open");
            await hasta("document.querySelector('#lista-citas').textContent.includes('PRUEBA NAVEGADOR')");
            await js("Array.from(document.querySelectorAll('#lista-citas tr')).find(e=>e.textContent.includes('PRUEBA NAVEGADOR')).setAttribute('data-qa-cita','')");
            await click("[data-qa-cita] button");
            await hasta("document.querySelector('#contenido-detalle-cita select')?.options.length > 1");
            const trabajadora = await js("document.querySelector('#contenido-detalle-cita select').options[1].value");
            if (process.argv.includes("--auditoria")) {
                await click("#contenido-detalle-cita details summary");
                await hasta("document.querySelector('#contenido-detalle-cita details').textContent.includes('reprogramacion') && document.querySelector('#contenido-detalle-cita details').textContent.includes('aprobar_adelanto')");
            }
            await llenar("#contenido-detalle-cita select", trabajadora);
            await click("#contenido-detalle-cita form button");
            await hasta("!document.querySelector('#detalle-cita').open");
            assert.equal((await consultar()).recordset[0].id_trabajador, Number(trabajadora));
            await click(".eq-salir");
            await hasta("location.pathname === '/login.html'");
            await entrar((process.env.YULISA_DEMO_WORKER_EMAIL || "trabajadora@example.test"), "/trabajador.html");
            await click('main a[href="admin-citas.html"]');
            await hasta("location.pathname === '/admin-citas.html' && document.readyState === 'complete' && !document.body.classList.contains('eq-validando')");
            await llenar("#fecha-agenda", "2030-01-15");
            const enlace = `#lista-citas a[href="atencion.html?id_cita=${reserva.id_cita}"]`;
            try {
                await hasta(`!!document.querySelector(${JSON.stringify(enlace)})`);
                await click(enlace);
            } catch (error) {
                await captura("agenda-trabajadora-error.png");
                throw error;
            }
            await hasta("location.pathname === '/atencion.html' && document.querySelector('#listaServicios')?.textContent.includes('Manicure clásica')");
            aceptarDialogos();
            await click("#btnFinalizar");
            await hasta("location.pathname === '/boletas.html'");
            const [atendida] = (await consultar()).recordset;
            assert.equal(atendida.estado, "ATENDIDA");
            assert.ok(atendida.id_boleta);
            await captura("boleta-atencion-demo.png");
        });
        const [fila] = (await consultar()).recordset;
        await fs.writeFile(path.join(salida, "reserva-navegador.json"), JSON.stringify({
            aprobado: true, estados_cita: ["PENDIENTE", "CONFIRMADA", fila.estado],
            estado_adelanto: fila.pago, precio_catalogo: fila.precio_unitario, boleta_generada: Boolean(fila.id_boleta)
        }, null, 2) + "\n");
        console.log("Reserva, adelanto, aprobación, asignación, atención y emisión de boleta ficticios verificados en Chrome y SQL.");
    } finally {
        const limpieza = await pool.request().input("email", sql.VarChar(150), email).query(`
            SET XACT_ABORT ON;
            BEGIN TRAN;
            DELETE p OUTPUT DELETED.voucher_url FROM pagos p JOIN citas c ON c.id_cita=p.id_cita
              JOIN clientes cl ON c.id_cliente=cl.id_cliente WHERE cl.email=@email;
            DELETE bd FROM boleta_detalle bd JOIN boletas b ON b.id_boleta=bd.id_boleta
              JOIN citas c ON c.id_cita=b.id_cita JOIN clientes cl ON c.id_cliente=cl.id_cliente WHERE cl.email=@email;
            DELETE b FROM boletas b JOIN citas c ON c.id_cita=b.id_cita
              JOIN clientes cl ON c.id_cliente=cl.id_cliente WHERE cl.email=@email;
            DELETE d FROM cita_detalle d JOIN citas c ON c.id_cita=d.id_cita
              JOIN clientes cl ON c.id_cliente=cl.id_cliente WHERE cl.email=@email;
            DELETE c FROM citas c JOIN clientes cl ON c.id_cliente=cl.id_cliente WHERE cl.email=@email;
            DELETE FROM clientes WHERE email=@email;
            COMMIT;`);
        for (const { voucher_url } of limpieza.recordset || []) await limpiarVoucherDemo(voucher_url);
    }
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => sql.close());
