const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { mkdtemp, readFile, writeFile, mkdir } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");

const carpeta = path.resolve(__dirname, "../../YulisaSpa-Demo-CD");
const salida = path.resolve(process.env.YULISA_QA_DIR || ".qa-local");
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function esperar(fn, contexto, limite = 15000) {
    const inicio = Date.now();
    while (Date.now() - inicio < limite) {
        if (await fn()) return;
        await dormir(100);
    }
    throw Error("No se cumplió: " + contexto);
}

async function main() {
    const perfil = await mkdtemp(path.join(tmpdir(), "yulisa-cd-"));
    const chrome = spawn(process.env.CHROME_BIN || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
        "--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + perfil,
        "--disable-background-networking", "--no-first-run", "--no-default-browser-check",
        "--allow-file-access-from-files", "about:blank"
    ], { stdio: "ignore", windowsHide: true });
    let conexion;
    try {
        let puerto;
        await esperar(async () => {
            puerto = await readFile(path.join(perfil, "DevToolsActivePort"), "utf8").then((t) => t.split("\n")[0]).catch(() => "");
            return puerto;
        }, "puerto de DevTools");
        const tabs = await (await fetch("http://127.0.0.1:" + puerto + "/json/list")).json();
        conexion = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
            conexion.addEventListener("open", resolve, { once: true });
            conexion.addEventListener("error", reject, { once: true });
        });
        const pendientes = new Map();
        const excepciones = [];
        const red = [];
        let id = 0;
        conexion.addEventListener("message", ({ data }) => {
            const m = JSON.parse(data);
            if (m.method === "Runtime.exceptionThrown") excepciones.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
            if (m.method === "Network.responseReceived") {
                const { url, status } = m.params.response;
                if (url.startsWith("file://")) red.push({ url, status });
            }
            const p = pendientes.get(m.id);
            if (!p) return;
            pendientes.delete(m.id);
            if (m.error) p.reject(Error(m.error.message)); else p.resolve(m.result);
        });
        const cdp = (method, params = {}) => new Promise((resolve, reject) => {
            pendientes.set(++id, { resolve, reject });
            conexion.send(JSON.stringify({ id, method, params }));
        });
        const js = async (expresion) => {
            const r = await cdp("Runtime.evaluate", { expression: expresion, awaitPromise: true, returnByValue: true });
            if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
            return r.result.value;
        };
        const hasta = (expresion, contexto) => esperar(() => js(expresion), contexto || expresion);
        const ir = async (archivo) => {
            await cdp("Page.navigate", { url: "file:///" + path.join(carpeta, archivo).replace(/\\/g, "/") });
            await hasta('document.readyState === "complete"', archivo);
        };
        const captura = async (nombre) => {
            const { data } = await cdp("Page.captureScreenshot", { format: "png" });
            await mkdir(salida, { recursive: true });
            await writeFile(path.join(salida, nombre), Buffer.from(data, "base64"));
        };
        for (const d of ["Runtime", "Page", "Network"]) await cdp(d + ".enable");
        await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

        await ir("index.html");
        await hasta('document.querySelectorAll(".servicio").length >= 10', "servicios de portada");
        assert.equal(await js('[...document.querySelectorAll(".servicio-foto")].filter(i => i.complete && i.naturalWidth > 0).length > 0'), true, "imágenes de portada");
        assert.equal(await js('document.body.textContent.includes("Imagen ilustrativa")'), true, "aviso ilustrativa");
        await captura("demo-cd-portada.png");

        await js('document.getElementById("lia-boton").click()');
        await js('document.getElementById("lia-entrada").value = "hola"; document.getElementById("lia-entrada").dispatchEvent(new Event("input", { bubbles: true }));');
        await js('document.getElementById("lia-formulario").requestSubmit()');
        await hasta('document.querySelectorAll(".lia-mensaje").length >= 2', "respuesta de LÍA");
        await captura("demo-cd-lia.png");

        await ir("tienda.html");
        await hasta('document.querySelectorAll(".tarjeta-producto").length >= 10', "productos de tienda");
        assert.equal(await js('[...document.querySelectorAll(".foto-producto")].filter(i => i.complete && i.naturalWidth > 0).length > 0'), true, "fotos de tienda");
        assert.equal(await js('[...document.querySelectorAll(".foto-producto")].filter(i => i.complete && i.naturalWidth === 0).length'), 0, "fotos de tienda rotas");
        await js('document.querySelector("[data-agregar]").click()');
        await hasta('document.querySelectorAll("[data-bolsa] .linea-bolsa, .linea-bolsa").length > 0 || document.getElementById("contador-bolsa")?.textContent !== "0"', "producto agregado");
        await captura("demo-cd-tienda.png");

        const idServicio = await js('window.DATOS_DEMO["GET /api/servicios"].datos.find(s => s.precio != null && Number.isFinite(Number(s.precio))).id_servicio');
        await ir("reservar.html?fecha=2026-12-10&hora=10:00&servicios=" + idServicio);
        await hasta('document.querySelectorAll(".resumen-servicio").length >= 1', "servicio de reserva");
        await captura("demo-cd-reserva.png");

        await ir("login.html");
        await js('document.getElementById("email").value = "admin@salonbelleza.com"; document.getElementById("password").value = "Admin123";');
        await js('document.getElementById("formulario-login").requestSubmit()');
        await esperar(async () => (await js("location.pathname")).endsWith("admin.html"), "redirección a admin", 20000);
        await hasta('document.querySelectorAll("#agenda-panel tr").length > 0', "agenda del panel");
        assert.equal(await js('document.body.textContent.includes("Citas")'), true, "panel de administración");
        await captura("demo-cd-admin.png");

        const erroresRed = red.filter((r) => r.status >= 400 && !r.url.includes("/api/"));
        assert.deepEqual(excepciones, [], "excepciones JS");
        assert.deepEqual(erroresRed, [], "recursos locales con error");
        console.log("Demo CD: portada, LÍA, tienda, reserva y panel funcionan sin servidor. Sin excepciones JS.");
    } finally {
        conexion?.close();
        chrome.kill();
    }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
