const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFile, writeFile, mkdir } = require("node:fs/promises");
const path = require("node:path");

const base = process.env.YULISA_QA_URL || "http://127.0.0.1:3000";
const salida = path.resolve("docs/qa");
const archivo = path.join(salida, "estabilidad.json");
const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(ruta, opciones) {
    return fetch(base + ruta, { signal: AbortSignal.timeout(6000), ...opciones });
}

async function catalogos() {
    const [s, p] = await Promise.all([get("/api/servicios"), get("/api/tienda/productos")]);
    assert.equal(s.status, 200);
    assert.equal(p.status, 200);
    const [servicios, productos] = await Promise.all([s.json(), p.json()]);
    return {
        servicios: servicios.datos.map(({ id_servicio, precio }) => [id_servicio, precio]).sort(),
        productos: productos.datos.map(({ id_producto, precio, disponible }) => [id_producto, precio, disponible]).sort()
    };
}

async function main() {
    assert.equal((await get("/index.html")).status, 200);
    const fase = process.argv[2];
    const evidencia = await readFile(archivo, "utf8").then(JSON.parse).catch((error) => {
        if (error.code === "ENOENT") return {};
        throw error;
    });
    if (fase === "--motor-caido" || fase === "--motor-activo") {
        const caido = fase === "--motor-caido";
        const respuesta = await get("/api/lia/chat", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mensaje: "Hola Lía", sesion: randomUUID() })
        });
        assert.equal(respuesta.status, caido ? 503 : 200);
        const datos = await respuesta.json();
        assert.match(caido ? datos.mensaje : datos.respuesta, caido ? /temporalmente/ : /hola/i);
        evidencia[caido ? "motor_caido" : "motor_restablecido"] = respuesta.status;
    } else if (fase === "--sql-antes") {
        evidencia.catalogo_antes = await catalogos();
    } else if (fase === "--sql-despues") {
        assert.ok(evidencia.catalogo_antes, "Registra el catálogo antes del reinicio.");
        const inicio = Date.now();
        let actuales;
        while (!actuales) {
            try { actuales = await catalogos(); }
            catch (error) {
                if (Date.now() - inicio > 45000) throw error;
                await dormir(800);
            }
        }
        assert.deepEqual(actuales, evidencia.catalogo_antes);
        evidencia.sql_catalogo_persistente = true;
    } else throw Error("Indica --motor-caido, --motor-activo, --sql-antes o --sql-despues.");
    await mkdir(salida, { recursive: true });
    await writeFile(archivo, JSON.stringify(evidencia, null, 2) + "\n");
    console.log("OK", fase);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
