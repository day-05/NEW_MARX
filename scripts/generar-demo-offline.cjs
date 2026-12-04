/*
 * Genera YulisaSpa-Demo-CD: copia el frontend y congela respuestas de la API
 * para abrir la demostración con doble clic, sin servidor ni base de datos.
 */
const fs = require("node:fs/promises");
const path = require("node:path");

const raiz = path.resolve(__dirname, "..");
const origen = path.join(raiz, "frontend", "public");
const destino = path.join(raiz, "YulisaSpa-Demo-CD");
const base = process.env.YULISA_QA_URL || "http://127.0.0.1:3090";

const rutas = [
    "configuracion", "servicios", "productos", "citas", "boletas", "trabajadores",
    "servicios/gestion", "productos/gestion", "productos/inventario", "productos/movimientos",
    "productos/atencion", "pagos/pendientes", "tienda/productos", "tienda/yape",
    "tienda/gestion/pedidos?modo=demo", "tienda/gestion/categorias", "tienda/gestion/indicadores",
    "lia/lab/evaluacion"
];

async function credenciales() {
    const archivo = path.join(raiz, ".env.qa");
    const texto = await fs.readFile(archivo, "utf8").catch(() => "");
    const valor = (clave) => process.env[clave] || texto.match(new RegExp(`^${clave}=(.+)$`, "m"))?.[1]?.trim();
    return { email: valor("YULISA_DEMO_ADMIN_EMAIL"), password: valor("YULISA_DEMO_ADMIN_PASSWORD") };
}

async function obtenerToken() {
    const { email, password } = await credenciales();
    if (!email || !password) throw new Error("Faltan YULISA_DEMO_ADMIN_EMAIL/PASSWORD en .env.qa.");
    const respuesta = await fetch(base + "/api/usuarios/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    });
    const datos = await respuesta.json();
    if (!respuesta.ok || !datos.ok) throw new Error("No se pudo iniciar sesión para capturar los datos.");
    return datos.token;
}

async function capturar(token) {
    const datos = {};
    for (const ruta of rutas) {
        const url = base + "/api/" + ruta;
        try {
            const respuesta = await fetch(url, { headers: { Authorization: "Bearer " + token } });
            if (!respuesta.ok) {
                console.warn(`  omitido ${ruta}: HTTP ${respuesta.status}`);
                continue;
            }
            const cuerpo = await respuesta.json();
            const clave = "GET " + new URL(url).pathname;
            datos[clave] = cuerpo;
            const total = Array.isArray(cuerpo?.datos) ? cuerpo.datos.length : "objeto";
            console.log(`  ${clave}: ${total}`);
        } catch (error) {
            console.warn(`  omitido ${ruta}: ${error.message}`);
        }
    }
    return datos;
}

async function inyectar() {
    const archivos = (await fs.readdir(destino)).filter((n) => n.endsWith(".html"));
    for (const archivo of archivos) {
        const ruta = path.join(destino, archivo);
        let html = await fs.readFile(ruta, "utf8");
        if (html.includes("offline-api.js")) continue;
        const etiquetas = '    <script src="datos-demo.js"></script>\n    <script src="offline-api.js"></script>\n';
        if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => m + "\n" + etiquetas);
        else html = html.replace(/<html[^>]*>/i, (m) => m + "\n<head>\n" + etiquetas + "</head>");
        await fs.writeFile(ruta, html);
    }
    console.log(`  scripts inyectados en ${archivos.length} páginas`);
}

async function main() {
    console.log("Capturando datos de la demo…");
    const token = await obtenerToken();
    const datos = await capturar(token);

    console.log("Copiando el sitio…");
    if (!destino.startsWith(raiz + path.sep) || path.basename(destino) !== "YulisaSpa-Demo-CD") {
        throw new Error("Ruta de salida inesperada.");
    }
    await fs.rm(destino, { recursive: true, force: true });
    await fs.cp(origen, destino, { recursive: true });

    await fs.writeFile(path.join(destino, "datos-demo.js"),
        "window.DATOS_DEMO = " + JSON.stringify(datos, null, 2) + ";\n");
    await fs.copyFile(path.join(__dirname, "demo-offline", "offline-api.js"), path.join(destino, "offline-api.js"));
    await fs.copyFile(path.join(__dirname, "demo-offline", "LEEME.txt"), path.join(destino, "LEEME.txt"));
    await inyectar();

    const tamaño = (await fs.readdir(destino, { withFileTypes: true }))
        .filter((e) => e.isFile()).length;
    console.log(`Listo: ${destino} (${tamaño} archivos en la raíz). Abre index.html con doble clic.`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
