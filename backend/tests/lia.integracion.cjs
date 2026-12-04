const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");

const base = process.env.YULISA_QA_URL || "http://127.0.0.1:3000";
const evidencia = [];

async function pedir(ruta, cuerpo, token) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const respuesta = await fetch(base + ruta, {
        method: cuerpo ? "POST" : "GET",
        headers,
        body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
    return { estado: respuesta.status, datos: await respuesta.json() };
}

async function entrar(email) {
    const password = email === (process.env.YULISA_DEMO_WORKER_EMAIL || "trabajadora@example.test")
        ? (process.env.YULISA_DEMO_WORKER_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD)
        : (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD);
    assert.ok(password, "Define YULISA_DEMO_LOGIN_PASSWORD para probar las cuentas ficticias.");
    const { estado, datos } = await pedir("/api/usuarios/login", { email, password });
    assert.equal(estado, 200);
    assert.ok(datos.token);
    return datos.token;
}

async function main() {
    assert.equal((await pedir("/api/lia/health")).estado, 200);
    const config = await pedir("/api/configuracion");
    assert.equal(config.datos.descripcion_hero, "Entorno de desarrollo", "Ejecuta las pruebas en la base de demostración.");
    const admin = await entrar((process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"));
    const trabajadora = await entrar((process.env.YULISA_DEMO_WORKER_EMAIL || "trabajadora@example.test"));
    assert.equal((await pedir("/api/lia/lab/evaluacion")).estado, 401);
    assert.equal((await pedir("/api/lia/lab/evaluacion", null, trabajadora)).estado, 403);
    const { estado, datos } = await pedir("/api/lia/lab/evaluacion", null, admin);
    assert.equal(estado, 200);
    assert.equal(Object.keys(datos.evaluacion.modelos).length, 4);
    assert.equal(datos.membresias.length, 21);
    assert.equal((await pedir("/api/lia/chat", { mensaje: " ", sesion: randomUUID() })).estado, 400);
    assert.equal((await pedir("/api/lia/lab/chat", { mensaje: "Hola", sesion: randomUUID() })).estado, 401);
    const servicios = await pedir("/api/servicios");
    const productos = await pedir("/api/tienda/productos");
    assert.equal(servicios.estado, 200);
    assert.equal(productos.estado, 200);
    assert.ok(servicios.datos.datos.length >= 12);
    assert.ok(productos.datos.datos.length >= 14);
    assert.equal(productos.datos.datos.find((p) => p.nombre === "Shampoo suave")?.categoria_slug, "cabello");
    for (const html of ["index", "reservar", "tienda", "checkout", "seguimiento", "admin", "trabajador", "lia-lab"]) {
        const pagina = await fetch(`${base}/${html}.html`);
        assert.equal(pagina.status, 200);
        assert.match(pagina.headers.get("content-type"), /^text\/html/);
        await pagina.body.cancel();
    }

    async function preguntar(mensaje, comprobar, sesion = randomUUID()) {
        const { estado, datos } = await pedir("/api/lia/lab/chat", { sesion, mensaje }, admin);
        assert.equal(estado, 200);
        comprobar(datos);
        console.log("OK", mensaje, "→", datos.traza.objetivo);
        evidencia.push(datos);
        return datos;
    }

    await preguntar("¿Qué servicios ofrecen?", (d) => {
        assert.match(d.respuesta, /Balayage|Hidratación capilar/);
        assert.equal(d.traza.herramientas[0].http, 200);
    });
    await preguntar("¿Cuánto demora el alisado?", (d) => assert.match(d.respuesta, /120 min/));
    const memoria = randomUUID();
    await preguntar("Recomiéndame algo para cabello seco con S/ 60", (d) => {
        assert.match(d.respuesta, /Hidratación capilar/);
        assert.ok(d.traza.seleccion.costo_centimos <= 6000);
        assert.ok(d.traza.seleccion.reglas.includes("R5"));
        assert.ok(d.traza.seleccion.difusa.presupuesto.mamdani > 0);
    }, memoria);
    await preguntar("Ahora solo tengo 20 soles", (d) => {
        assert.equal(d.traza.memoria.presupuesto, 2000);
        assert.equal(d.traza.seleccion, null);
        assert.match(d.respuesta, /presupuesto/);
    }, memoria);
    await preguntar("Mejor para uñas, hasta S/ 40", (d) => {
        assert.deepEqual(d.traza.memoria.preferencias, ["unas"]);
        assert.match(d.respuesta, /Manicure clásica/);
    }, memoria);
    await preguntar("Combina dos tratamientos de cabello y uñas hasta S/ 85", (d) => {
        assert.equal(d.traza.seleccion.ids.length, 2);
        assert.ok(d.traza.seleccion.costo_centimos <= 8500);
        const maximo = Math.max(...d.traza.alternativas.filter((a) => a.factible).map((a) => a.utilidad));
        assert.equal(d.traza.seleccion.utilidad, maximo);
        assert.deepEqual(d.traza.busquedas.map((b) => b.algoritmo), ["Greedy", "A*"]);
        assert.ok(d.traza.busquedas[1].solucion.costo_centimos <= d.traza.busquedas[0].solucion.costo_centimos);
    });
    await preguntar("Recomiéndame un tratamiento de cejas, tengo 25 minutos y S/ 60", (d) => {
        assert.match(d.respuesta, /Diseño de cejas/);
        assert.ok(d.traza.alternativas.some((a) => a.reglas.includes("R4")));
        assert.ok(d.traza.seleccion.difusa.tiempo.sugeno > 0);
    });
    await preguntar("Quiero combinar alisado y balayage", (d) => {
        assert.equal(d.traza.seleccion, null);
        assert.ok(d.traza.alternativas.some((a) => a.reglas.includes("R3")));
    });
    await preguntar("Quiero dos shampoos suaves hasta S/ 60", (d) => {
        assert.match(d.respuesta, /Shampoo suave.*56\.00.*2 unidades/);
        assert.ok(d.traza.herramientas.some((h) => h.herramienta === "cotizar_stock"));
    });
    await preguntar("Quiero 100 unidades de shampoo suave", (d) => {
        assert.match(d.respuesta, /entre 1 y 99/);
        assert.ok(!d.traza.herramientas.some((h) => h.herramienta === "cotizar_stock"));
    });
    await preguntar("¿Hay mascarilla capilar hidratante?", (d) => {
        assert.match(d.respuesta, /existencias/);
        assert.equal(d.traza.seleccion, null);
    });
    await preguntar("Combina dos productos para cabello por 60 soles", (d) => {
        assert.equal(d.traza.seleccion.ids.length, 2);
        assert.ok(d.traza.seleccion.costo_centimos <= 6000);
    });
    await preguntar("¿Qué tiempo hará mañana en Lima?", (d) => assert.match(d.respuesta, /tratamientos, productos/));
    await preguntar("¿Dónde veo mi pedido?", (d) => assert.equal(d.enlace.ruta, "seguimiento.html"));
    const cita = randomUUID();
    await preguntar("Quiero agendar una cita", (d) => assert.equal(d.traza.memoria.faltante, "servicio"), cita);
    await preguntar("manicure clásica", (d) => assert.equal(d.traza.memoria.faltante, "fecha"), cita);
    await preguntar("10/01/2030 a las 11:00", (d) => {
        assert.match(d.respuesta, /cruce/);
        assert.equal(d.traza.herramientas.at(-1).disponible, false);
        assert.equal(d.enlace, null);
    }, cita);
    await preguntar("13:30", (d) => {
        assert.match(d.respuesta, /confirmación.*validar el pago/);
        assert.match(d.enlace.ruta, /^reservar\.html\?fecha=2030-01-10&hora=13%3A30&servicios=/);
        assert.equal(d.traza.herramientas.at(-1).disponible, true);
    }, cita);
    const contexto = randomUUID();
    await preguntar("Quiero agendar una cita", (d) => assert.equal(d.traza.objetivo, "reserva"), contexto);
    await preguntar("QUIERO UN POLLLO", (d) => {
        assert.equal(d.traza.objetivo, "fuera_dominio");
        assert.deepEqual(d.traza.memoria, {});
        assert.ok(!d.traza.herramientas.some((h) => h.herramienta === "agenda"));
    }, contexto);
    await preguntar("VE", (d) => {
        assert.equal(d.traza.objetivo, "desconocido");
        assert.match(d.respuesta, /detalle/);
        assert.equal(d.enlace, null);
    }, contexto);
    await preguntar("Quiero un shampoo", (d) => assert.equal(d.traza.objetivo, "productos"), contexto);
    await preguntar("Mejor olvídalo", (d) => {
        assert.equal(d.traza.objetivo, "cancelar_objetivo");
        assert.deepEqual(d.traza.memoria, {});
    }, contexto);
    const publico = await pedir("/api/lia/chat", { mensaje: "Hola Lía", sesion: cita });
    assert.equal(publico.estado, 200);
    assert.deepEqual(Object.keys(publico.datos).sort(), ["enlace", "respuesta"]);
    assert.match(publico.datos.respuesta, /Hola/);
    const carpeta = path.resolve(process.env.YULISA_QA_DIR || path.join(__dirname, "../../.qa-local"));
    await mkdir(carpeta, { recursive: true });
    const ruta = path.join(carpeta, "conversaciones-demo-integracion.json");
    await writeFile(ruta, JSON.stringify(evidencia, null, 2) + "\n");
    console.log(`${evidencia.length} mensajes de integración verificados con Express, FastAPI y SQL Server.`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
