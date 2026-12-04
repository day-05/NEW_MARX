const assert = require("node:assert/strict");
const { writeFile } = require("node:fs/promises");
const { randomInt, randomUUID } = require("node:crypto");
const path = require("node:path");
const { poolPromise, sql } = require("../../backend/src/config/database");
const { conChrome, salida } = require("./chrome.cjs");

async function main() {
    const password = (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD);
    assert.ok(password);
    assert.equal(process.env.DB_PORT, "14330");
    const pool = await poolPromise;
    assert.deepEqual((await pool.request().query("SELECT DB_NAME() AS base, descripcion_hero AS marca FROM configuracion")).recordset[0],
        { base: "YulisaSpaDB", marca: "Entorno de desarrollo" });
    const marca = "QA " + randomUUID().slice(0, 12);
    const nombres = { servicio: marca + " servicio", producto: marca + " producto", categoria: marca + " categoria" };
    const email = "qa-equipo-" + randomUUID() + "@example.test";
    const clave = "Qa9!" + randomUUID();
    const original = (await pool.request().query("SELECT TOP 1 id, telefono, logo_url, subtitulo_hero FROM configuracion")).recordset[0];
    const resultados = [];
    function probar(nombre, obtenido, esperado) {
        assert.deepEqual(obtenido, esperado, nombre);
        resultados.push({ nombre, esperado, obtenido, aprobado: true });
        console.log("OK", nombre);
    }
    const leer = async () => (await pool.request()
        .input("servicio", sql.VarChar(150), nombres.servicio)
        .input("producto", sql.VarChar(150), nombres.producto)
        .input("categoria", sql.NVarChar(100), nombres.categoria)
        .query(`SELECT s.precio, s.estado, s.duracion_minutos FROM servicios s WHERE s.nombre=@servicio;
            SELECT p.precio, p.stock, p.estado, c.nombre categoria
                FROM productos p JOIN producto_categorias c ON c.id_categoria=p.id_categoria WHERE p.nombre=@producto;
            SELECT activa FROM producto_categorias WHERE nombre=@categoria;`)).recordsets.map((filas) => filas[0]);
    try {
        await conChrome(async ({ ir, ancho, click, llenar, hasta, js, aceptarDialogos }) => {
            await ancho(1366, 768);
            await ir("/login.html");
            await llenar("#email", (process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"));
            await llenar("#password", password);
            await click("#btn-login");
            await hasta("location.pathname === '/admin.html' && !!document.querySelector('.eq-lateral')");

            async function marcar(selector, texto) {
                const consulta = `Array.from(document.querySelectorAll(${JSON.stringify(selector)}))
                    .find(e=>e.textContent.includes(${JSON.stringify(texto)}))`;
                await hasta(`!!(${consulta})`);
                await js(`(${consulta}).setAttribute('data-qa-fila','')`);
            }

            await ir("/admin-pedidos.html?vista=categorias");
            await llenar('#form-categoria [name="nombre"]', nombres.categoria);
            await click("#form-categoria button[type=submit]");
            await marcar("#filas-categorias tr", nombres.categoria);
            probar("Crear categoría desde administración", (await leer())[2], { activa: true });

            await ir("/admin-servicios.html");
            await click(".eq-filtros .eq-boton");
            await llenar("#nombre", nombres.servicio);
            await llenar("#descripcion", "Ejemplo temporal de QA");
            await llenar("#precio", "33");
            await llenar("#duracion", "35");
            await click("#formulario-servicio button[type=submit]");
            await marcar("#lista-servicios article", nombres.servicio);
            probar("Crear servicio desde administración", (await leer())[0], { precio: 33, estado: true, duracion_minutos: 35 });
            await click("[data-qa-fila] [data-editar]");
            await llenar("#precio", "38");
            await click("#formulario-servicio button[type=submit]");
            await hasta(`document.querySelector('#lista-servicios').textContent.includes(${JSON.stringify(nombres.servicio)}) &&
                Array.from(document.querySelectorAll('#lista-servicios article')).find(e=>e.textContent.includes(${JSON.stringify(nombres.servicio)}))?.textContent.includes('38.00')`);
            probar("Editar precio de servicio", (await leer())[0].precio, 38);
            await marcar("#lista-servicios article", nombres.servicio);
            aceptarDialogos();
            await click("[data-qa-fila] [data-desactivar]");
            await hasta(`Array.from(document.querySelectorAll('#lista-servicios article')).some(e => e.textContent.includes(${JSON.stringify(nombres.servicio)}) && !e.querySelector('[data-desactivar]'))`);
            probar("Desactivar servicio", (await leer())[0].estado, false);

            await ir("/admin-productos.html");
            await click(".eq-filtros .eq-boton");
            await llenar("#nombre", nombres.producto);
            await llenar("#descripcion", "Ejemplo temporal de QA");
            await llenar("#precio", "22");
            await llenar("#stock", "7");
            await hasta(`Array.from(document.querySelector('#id_categoria').options)
                .some(o=>o.textContent===${JSON.stringify(nombres.categoria)})`);
            const categoriaId = await js(`Array.from(document.querySelector('#id_categoria').options)
                .find(o=>o.textContent===${JSON.stringify(nombres.categoria)}).value`);
            await llenar("#id_categoria", categoriaId);
            await click("#formulario-producto button[type=submit]");
            await marcar("#filas-inventario tr", nombres.producto);
            probar("Crear producto con categoría", (await leer())[1], {
                precio: 22, stock: 7, estado: true, categoria: nombres.categoria
            });
            await click("[data-qa-fila] button:first-of-type");
            await llenar("#precio", "24");
            await click("#formulario-producto button[type=submit]");
            await hasta(`Array.from(document.querySelectorAll('#filas-inventario tr')).some(e=>e.textContent.includes(${JSON.stringify(nombres.producto)}) && e.textContent.includes('24.00'))`);
            probar("Editar precio de producto", (await leer())[1].precio, 24);
            await marcar("#filas-inventario tr", nombres.producto);
            await click("[data-qa-fila] button:nth-of-type(2)");
            await llenar("#stockCantidad", "2");
            await llenar("#stockMotivo", "Validación temporal de QA");
            await click("#formularioStock button[type=submit]");
            await hasta(`Array.from(document.querySelectorAll('#filas-inventario tr')).some(e=>e.textContent.includes(${JSON.stringify(nombres.producto)}) && e.cells[2].textContent==='9')`);
            probar("Registrar entrada de stock", (await leer())[1].stock, 9);
            await marcar("#filas-inventario tr", nombres.producto);
            await click("[data-qa-fila] button[aria-label^=Desactivar]");
            await hasta(`Array.from(document.querySelectorAll('#filas-inventario tr')).some(e=>e.textContent.includes(${JSON.stringify(nombres.producto)}) && e.dataset.stock==='inactivo')`);
            probar("Desactivar producto", (await leer())[1].estado, false);
            await ir("/tienda.html");
            await hasta("document.querySelectorAll('.tarjeta-producto').length >= 14");
            probar("Producto desactivado ausente en tienda", await js(`!document.querySelector('#productos-tienda').textContent.includes(${JSON.stringify(nombres.producto)})`), true);
            await ir("/admin-pedidos.html?vista=categorias");
            await marcar("#filas-categorias tr", nombres.categoria);
            await click("[data-qa-fila] [data-editar-categoria]");
            await click('#form-categoria [name="activa"]');
            await click("#form-categoria button[type=submit]");
            await hasta("document.querySelector('#estado-categorias').textContent.includes('guardada')");
            probar("Ocultar categoría editada", (await leer())[2], { activa: false });

            const leerCuenta = async () => (await pool.request().input("email", sql.VarChar(150), email).query(`
                SELECT t.especialidad, u.estado FROM usuarios u
                    JOIN trabajadores t ON t.id_usuario=u.id_usuario WHERE u.email=@email;`)).recordset[0];
            await ir("/admin-trabajadores.html");
            await click("#btn-nuevo-trabajador");
            for (const [campo, valor] of Object.entries({ dni: String(randomInt(93000000, 94000000)),
                nombres: "Equipo", apellidos: "Temporal", especialidad: "Cuidado capilar", email, password: clave })) {
                await llenar("#" + campo, valor);
            }
            await click("#form-trabajador button[type=submit]");
            await marcar("#lista-trabajadores article", email);
            probar("Crear cuenta de trabajadora ficticia", await leerCuenta(), { especialidad: "Cuidado capilar", estado: true });
            await click("[data-qa-fila] button:first-of-type");
            await hasta("document.querySelector('#modal-trabajador').classList.contains('visible')");
            await llenar("#especialidad", "Manicure y pedicure");
            await click("#form-trabajador button[type=submit]");
            await hasta(`Array.from(document.querySelectorAll('#lista-trabajadores article')).some(c=>c.textContent.includes(${JSON.stringify(email)}) && c.textContent.includes('Manicure y pedicure'))`);
            probar("Modificar especialidad", (await leerCuenta()).especialidad, "Manicure y pedicure");
            await marcar("#lista-trabajadores article", email);
            await click("[data-qa-fila] button:last-of-type");
            await hasta(`Array.from(document.querySelectorAll('#lista-trabajadores article')).some(c=>c.textContent.includes(${JSON.stringify(email)}) && c.textContent.includes('Sin acceso'))`);
            probar("Denegar el acceso a la cuenta", (await leerCuenta()).estado, false);
            await marcar("#lista-trabajadores article", email);
            await click("[data-qa-fila] button:last-of-type");
            await hasta(`Array.from(document.querySelectorAll('#lista-trabajadores article')).some(c=>c.textContent.includes(${JSON.stringify(email)}) && c.textContent.includes('Con acceso'))`);
            probar("Restituir el acceso", (await leerCuenta()).estado, true);

            await ir("/admin-config.html");
            await hasta("document.querySelector('#nombre_salon').value.includes('Yulisa')");
            await llenar("#subtitulo_hero", marca);
            probar("Vista previa de configuración", await js("document.querySelector('#vista-subtitulo').textContent"), marca);
            await click("#form-configuracion button[type=submit]");
            await hasta("document.querySelector('#mensaje-estado').textContent.includes('correctamente')");
            const config = await js("fetch('/api/configuracion').then(r=>r.json()).then(d=>d.subtitulo_hero)");
            probar("Configuración guardada y visible en el API público", config, marca);
        });
    } finally {
        await pool.request().input("servicio", sql.VarChar(150), nombres.servicio)
            .input("producto", sql.VarChar(150), nombres.producto)
            .input("categoria", sql.NVarChar(100), nombres.categoria)
            .input("email", sql.VarChar(150), email)
            .input("marca", sql.VarChar(150), marca)
            .input("configuracion", sql.Int, original.id)
            .input("subtitulo", sql.VarChar(150), original.subtitulo_hero)
            .input("logo", sql.VarChar(sql.MAX), original.logo_url)
            .input("telefono", sql.VarChar(30), original.telefono)
            .query(`SET XACT_ABORT ON; BEGIN TRAN;
                DELETE m FROM movimientos_inventario m JOIN productos p ON p.id_producto=m.id_producto WHERE p.nombre=@producto;
                DELETE FROM productos WHERE nombre=@producto;
                DELETE FROM servicios WHERE nombre=@servicio;
                DELETE FROM producto_categorias WHERE nombre=@categoria;
                DELETE t FROM trabajadores t JOIN usuarios u ON u.id_usuario=t.id_usuario WHERE u.email=@email;
                DELETE FROM usuarios WHERE email=@email;
                UPDATE configuracion SET subtitulo_hero=@subtitulo, logo_url=@logo, telefono=@telefono
                    WHERE id=@configuracion AND subtitulo_hero=@marca AND descripcion_hero='Entorno de desarrollo';
                COMMIT;`);
    }
    await writeFile(path.join(salida, "catalogo-admin.json"), JSON.stringify(resultados, null, 2) + "\n");
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => sql.close());
