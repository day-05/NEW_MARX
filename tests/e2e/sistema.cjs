const assert = require("node:assert/strict");
const { writeFile, mkdir } = require("node:fs/promises");
const path = require("node:path");
const { conChrome, salida } = require("./chrome.cjs");

conChrome(async ({ ancho, ir, hasta, click, llenar, js, captura, red, excepciones, cdp }) => {
    const casos = [], inventario = {};
    const password = (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD);
    assert.ok(password, "Define YULISA_DEMO_LOGIN_PASSWORD.");
    assert.equal(await js("true"), true);
    await ir("/index.html");
    assert.equal(await js("fetch('/api/configuracion').then(r=>r.json()).then(c=>c.descripcion_hero)"), "Entorno de desarrollo");

    function anotar(pagina) {
        return js(`Array.from(document.querySelectorAll('a[href],button,input,select,textarea,summary,[role=button]')).map(e => ({
            tipo:e.tagName.toLowerCase(), id:e.id, etiqueta:e.getAttribute('aria-label') ||
                (['INPUT','SELECT','TEXTAREA'].includes(e.tagName) ? e.labels?.[0]?.textContent.trim() : e.textContent.trim()) || '',
            destino:e.tagName==='A' ? e.getAttribute('href') : undefined, nombre:e.name || undefined,
            visible:!!e.getClientRects().length, deshabilitado:!!e.disabled
        }))`).then((controles) => { inventario[pagina] = controles; });
    }
    async function caso(nombre, esperado, ejecutar) {
        try {
            const obtenido = await ejecutar();
            casos.push({ nombre, esperado, obtenido: obtenido || esperado, aprobado: true });
            console.log("OK", nombre);
        } catch (error) {
            casos.push({ nombre, esperado, obtenido: error.message, aprobado: false });
            console.log("FALLO", nombre, error.message);
        }
    }
    async function entrar(email, destino) {
        await ir("/login.html");
        await anotar("login.html");
        await llenar("#email", email);
        await llenar("#password", email === (process.env.YULISA_DEMO_WORKER_EMAIL || "trabajadora@example.test")
            ? (process.env.YULISA_DEMO_WORKER_PASSWORD || password) : password);
        await click("#btn-login");
        await hasta(`location.pathname === '/${destino}' && !!document.querySelector('.eq-lateral')`,
            "redirección al panel de " + destino);
    }
    const status = (ruta, autenticar = false) => js(`fetch(${JSON.stringify(ruta)}, {headers:
        ${autenticar ? "{Authorization:'Bearer '+localStorage.getItem('token')}" : "{}"}}).then(r=>r.status)`);
    const elegir = async (selector, valor) => llenar(selector, valor);
    const sinDesborde = () => js("document.documentElement.scrollWidth <= innerWidth + 1");

    for (const [w, h] of [[1920, 1080], [1366, 768], [768, 1024], [390, 844], [360, 800]]) {
        await caso(`Responsive ${w}×${h}`, "Portada, tienda, bolsa y reserva sin desborde horizontal", async () => {
            await ancho(w, h);
            for (const ruta of ["/index.html", "/tienda.html?bolsa=1", "/reservar.html"]) {
                await ir(ruta);
                if (ruta.includes("tienda")) await hasta("document.querySelector('#dialogo-bolsa').open");
                assert.ok(await sinDesborde(), ruta);
            }
            await ir("/index.html");
            if (w <= 768) {
                await click(".menu-toggle");
                assert.equal(await js("document.querySelector('.menu-toggle').getAttribute('aria-expanded')"), "true");
                await click(".menu-toggle");
                assert.equal(await js("document.querySelector('.menu-toggle').getAttribute('aria-expanded')"), "false");
            }
            await captura(`portada-${w}.png`);
        });
    }
    await ancho(1366, 768);
    await caso("Servicios, galería y chat en portada", "Catálogo cargado, visor abre/cierra y chat responde", async () => {
        await ir("/index.html");
        await hasta("document.querySelector('#lista-servicios').children.length > 1");
        await anotar("index.html");
        await click("[data-ampliar]");
        await hasta("document.querySelector('#visor-foto')?.open");
        await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
        await hasta("!document.querySelector('#visor-foto').open");
        await click("#lia-boton");
        await click("#lia-ventana [data-lia-pregunta]");
        await hasta("document.querySelector('#lia-mensajes .lia-asistente:not(.lia-escribiendo)')?.textContent.length > 10");
        await click("#lia-cerrar");
        await hasta("document.querySelector('#lia-ventana').hidden");
    });
    await caso("Catálogo y búsqueda de tienda", "Filtra por rostro y abre el detalle del gel de S/ 26", async () => {
        await ir("/tienda.html");
        await hasta("document.querySelectorAll('.tarjeta-producto').length >= 14");
        await anotar("tienda.html");
        await click('[data-categoria="rostro"]');
        assert.ok(await js("document.querySelector('[data-categoria=rostro]').getAttribute('aria-pressed') === 'true'"));
        await llenar("#buscar-producto", "Gel limpiador");
        assert.equal(await js("document.querySelectorAll('.tarjeta-producto').length"), 1);
        await click(".tarjeta-producto [data-detalle]");
        await hasta("document.querySelector('#dialogo-producto').open");
        assert.match(await js("document.querySelector('#detalle-producto').textContent"), /Gel limpiador facial[\s\S]*26[.,]00/);
        await click("#dialogo-producto [data-cerrar]");
        await ir("/checkout.html");
        await anotar("checkout.html");
        await ir("/seguimiento.html");
        await anotar("seguimiento.html");
    });
    await caso("LÍA abre una reserva real", "El formulario conserva fecha, hora y servicio después del enlace", async () => {
        await ir("/index.html");
        await click("#lia-boton");
        await llenar("#lia-entrada", "Quiero agendar manicure clásica el 10/01/2030 a las 13:30.");
        await click("#lia-formulario button[type=submit]");
        await hasta("document.querySelector('#lia-mensajes a[href^=reservar]')");
        await click("#lia-mensajes a[href^=reservar]");
        await hasta("location.pathname === '/reservar.html' && !!document.querySelector('form')");
        const query = await js("Object.fromEntries(new URLSearchParams(location.search))");
        assert.equal(query.fecha, "2030-01-10");
        assert.equal(query.hora, "13:30");
        assert.match(query.servicios, /^\d+$/);
        await hasta("document.body.textContent.includes('Manicure clásica')");
        await anotar("reservar.html");
    });
    await caso("Permisos de visitante", "Inventario y laboratorio rechazan solicitudes sin sesión", async () => {
        assert.equal(await status("/api/productos/inventario"), 401);
        assert.equal(await status("/api/lia/lab/evaluacion"), 401);
        await cdp("Page.navigate", { url: (process.env.YULISA_QA_URL || "http://localhost:3000") + "/admin.html" });
        await hasta("location.pathname === '/login.html'");
    });
    await caso("Bolsa de visitante antes de entrar", "La visita conserva una selección independiente", async () => {
        await ir("/tienda.html");
        await hasta("document.querySelectorAll('.tarjeta-producto').length > 0");
        await llenar("#buscar-producto", "Shampoo suave");
        await click(".tarjeta-producto [data-agregar]");
        await hasta("document.querySelector('#contador-bolsa').textContent === '1'");
    });
    await caso("Acceso de administración", "Formulario de acceso válido y recurso privado disponible", async () => {
        await entrar((process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"), "admin.html");
        assert.equal(await status("/api/lia/lab/evaluacion", true), 200);
        await anotar("admin.html");
    });
    await caso("Separación de bolsa de administración", "La cuenta empieza vacía y conserva su propia selección", async () => {
        await ir("/tienda.html");
        await hasta("document.querySelectorAll('.tarjeta-producto').length > 0");
        assert.equal(await js("Tienda.leerBolsa().length"), 0);
        await llenar("#buscar-producto", "Gel limpiador facial");
        await click(".tarjeta-producto [data-agregar]");
        await hasta("document.querySelector('#lineas-bolsa').textContent.includes('Gel limpiador facial')");
    });
    await caso("Agenda de administración", "Vista semanal y vista general muestran el turno ficticio y su detalle", async () => {
        await ir("/admin-citas.html");
        await click('#vistas-agenda [data-vista="semana"]');
        assert.equal(await js("document.querySelector('[data-vista=semana]').getAttribute('aria-pressed')"), "true");
        await click('#vistas-agenda [data-vista="todas"]');
        await hasta("document.querySelector('#lista-citas').children.length > 0");
        await click('#lista-citas button[aria-label="Ver detalle de la cita"]');
        await hasta("document.querySelector('#detalle-cita').open");
        await click("#detalle-cita form button");
        await anotar("admin-citas.html");
    });
    await caso("Editor de servicios", "El editor de un servicio conserva su precio y permite cerrar", async () => {
        await ir("/admin-servicios.html");
        await click(".servicio-admin [data-editar]:not(:disabled)");
        await hasta("document.querySelector('dialog[open] #formulario-servicio')");
        assert.ok(await js("Number(document.getElementById('precio').value) > 0"));
        await anotar("admin-servicios.html");
        await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
        await hasta("!document.querySelector('dialog[open]')");
    });
    await caso("Gestión de productos e inventario", "Lista de inventario y formulario de producto con categorías", async () => {
        await ir("/admin-productos.html");
        await hasta("document.querySelectorAll('#filas-inventario tr').length >= 14");
        await click(".eq-filtros .eq-boton");
        await hasta("document.querySelectorAll('dialog[open] #id_categoria option').length > 1");
        await anotar("admin-productos.html");
    });
    await caso("Gestión de trabajadoras", "Personal de demostración y apertura/cancelación del formulario", async () => {
        await ir("/admin-trabajadores.html");
        await hasta("document.querySelector('#lista-trabajadores').textContent.includes('Demo')");
        await click("#btn-nuevo-trabajador");
        await click("#btn-cancelar");
        await anotar("admin-trabajadores.html");
    });
    await caso("Gestión de pedidos y categorías", "Bandeja de demostración y categorías de la tienda visibles", async () => {
        await ir("/admin-pedidos.html");
        await click('[data-modo="demo"]');
        await hasta("!document.querySelector('#aviso-demo-admin').hidden");
        await click('[data-vista="categorias"]');
        await hasta("document.querySelector('#filas-categorias').textContent.includes('Cabello')");
        await anotar("admin-pedidos.html");
        await click('[data-vista="yape"]');
        await hasta("!document.querySelector('#yape').hidden");
    });
    await caso("Boletas y adelantos", "Filtros de boletas y pestaña de adelantos operativos", async () => {
        await ir("/boletas.html");
        await click("#btn-mostrar-todas");
        await anotar("boletas.html");
        await click('#pagos-boletas-tabs a[href="pagos.html"]');
        await hasta("location.pathname === '/pagos.html'");
        await click("#btn-actualizar");
        await hasta("document.querySelector('#cantidad-pagos').textContent !== '—'");
        await anotar("pagos.html");
    });
    await caso("Configuración", "Formulario administrativo recibe el valor del salón de demostración", async () => {
        await ir("/admin-config.html");
        await hasta("document.querySelector('#form-configuracion input')?.value.includes('Yulisa')");
        await anotar("admin-config.html");
    });
    await caso("Laboratorio de IA", "Cuatro métricas, conjunto independiente, búsqueda y tiempo reales", async () => {
        await ir("/lia-lab.html");
        await hasta("document.querySelectorAll('#lab-metricas tbody tr').length === 4");
        await elegir("#lab-conjunto", "independiente");
        assert.match(await js("document.querySelector('#lab-metricas caption').textContent"), /independiente/);
        await llenar("#lab-mensaje", "Combina dos tratamientos de cabello y uñas hasta S/ 85.");
        await click("#lab-formulario button[type=submit]");
        await hasta("document.querySelector('#lab-historial').children.length === 1");
        assert.match(await js("document.querySelector('#lab-busqueda').textContent"), /A\*/);
        assert.match(await js("document.querySelector('#lab-plan').textContent"), /tiempo_ms/);
        assert.match(await js("document.querySelector('#lab-difusa').textContent"), /mamdani/);
        await anotar("lia-lab.html");
        await captura("laboratorio-qa.png");
        await click("#lab-reiniciar");
        assert.equal(await js("document.querySelector('#lab-historial').children.length"), 0);
    });
    await caso("Cierre de sesión de administración", "El visitante recupera su bolsa y pierde permisos de administrador", async () => {
        await ir("/admin.html");
        await click(".eq-salir");
        await hasta("location.pathname === '/login.html' && !localStorage.getItem('token')");
        await ir("/tienda.html?bolsa=1");
        await hasta("document.querySelector('#lineas-bolsa').textContent.includes('Shampoo suave')");
        assert.ok(await js("!document.querySelector('#lineas-bolsa').textContent.includes('Gel limpiador')"));
    });
    await caso("Rol trabajadora y agenda", "Entra al panel, consulta citas propias y se bloquea el laboratorio", async () => {
        await entrar((process.env.YULISA_DEMO_WORKER_EMAIL || "trabajadora@example.test"), "trabajador.html");
        await anotar("trabajador.html");
        assert.equal(await status("/api/lia/lab/evaluacion", true), 403);
        await click('main a[href="admin-citas.html"]');
        await hasta("location.pathname === '/admin-citas.html' && document.readyState === 'complete' && !document.body.classList.contains('eq-validando')");
        await click('#vistas-agenda [data-vista="todas"]');
        await hasta("document.querySelector('#mensaje').textContent.includes('No hay citas') || document.querySelector('#lista-citas tr')");
        assert.ok(await js("Array.from(document.querySelectorAll('[data-solo-admin]')).every(e=>e.hidden)"));
    });
    await caso("Separación de bolsa de trabajadora", "La segunda cuenta no ve la bolsa de la primera ni la de visitante", async () => {
        await ir("/tienda.html?bolsa=1");
        await hasta("document.querySelector('#dialogo-bolsa').open");
        assert.equal(await js("Tienda.leerBolsa().length"), 0);
        await ir("/trabajador.html");
        await click(".eq-salir");
        await hasta("location.pathname === '/login.html'");
        await entrar((process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"), "admin.html");
        await ir("/tienda.html?bolsa=1");
        await hasta("document.querySelector('#lineas-bolsa').textContent.includes('Gel limpiador facial')");
        assert.ok(await js("!document.querySelector('#lineas-bolsa').textContent.includes('Shampoo suave')"));
    });
    await caso("Chat ante pérdida de conexión", "El chat muestra el error y permite enviar de nuevo al recuperar la conexión", async () => {
        await ir("/index.html");
        await click("#lia-boton");
        const red = (offline) => cdp("Network.emulateNetworkConditions", {
            offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1
        });
        await red(true);
        try {
            await llenar("#lia-entrada", "¿Cuáles son los precios?");
            await click("#lia-formulario button[type=submit]");
            await hasta("document.querySelector('#lia-mensajes').textContent.includes('No pude responder ahora')");
        } finally {
            await red(false);
        }
        await llenar("#lia-entrada", "¿Cuánto cuesta el alisado?");
        await click("#lia-formulario button[type=submit]");
        await hasta("document.querySelector('#lia-mensajes').textContent.includes('250.00')");
    });
    await mkdir(salida, { recursive: true });
    await writeFile(path.join(salida, "sistema.json"), JSON.stringify({ casos, excepciones, errores_http: red.filter((r) => r.status >= 400) }, null, 2) + "\n");
    await writeFile(path.join(salida, "inventario-controles.json"), JSON.stringify(inventario, null, 2) + "\n");
    const describir = (t) => '"' + String(t).replaceAll('"', '""') + '"';
    await writeFile(path.join(salida, "sistema.csv"), ["nombre,esperado,obtenido,aprobado",
        ...casos.map((c) => Object.values(c).map(describir).join(","))].join("\n") + "\n");
    console.log(`${casos.filter((c) => c.aprobado).length}/${casos.length} casos de navegador aprobados. ${excepciones.length} excepciones JS.`);
    if (casos.some((c) => !c.aprobado) || excepciones.length) process.exitCode = 1;
}).catch((error) => { console.error(error); process.exitCode = 1; });
