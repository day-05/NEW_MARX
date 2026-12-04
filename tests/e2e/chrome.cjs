const { spawn } = require("node:child_process");
const { mkdtemp, readFile, writeFile, mkdir } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");

const base = process.env.YULISA_QA_URL || "http://localhost:3000";
const salida = path.resolve(process.env.YULISA_QA_DIR || "docs/qa");
const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function esperar(fn, contexto = "condición de Chrome", limite = 9000) {
    const inicio = Date.now();
    while (Date.now() - inicio < limite) {
        if (await fn()) return;
        await dormir(75);
    }
    throw Error("No se cumplió: " + contexto);
}

async function conChrome(ejecutar) {
    const perfil = await mkdtemp(path.join(tmpdir(), "yulisa-qa-"));
    const chrome = spawn(process.env.CHROME_BIN || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
        "--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + perfil,
        "--disable-background-networking", "--no-first-run", "--no-default-browser-check", "about:blank"
    ], { stdio: "ignore", windowsHide: true });
    let conexion;
    let errorChrome;
    chrome.on("error", (error) => { errorChrome = error; });
    try {
        let puerto;
        await esperar(async () => {
            if (errorChrome) throw errorChrome;
            puerto = await readFile(path.join(perfil, "DevToolsActivePort"), "utf8").then((t) => t.split("\n")[0]).catch(() => "");
            return puerto;
        }, "Puerto de DevTools");
        const tabs = await (await fetch("http://127.0.0.1:" + puerto + "/json/list")).json();
        conexion = new WebSocket(tabs.find((tab) => tab.type === "page").webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
            conexion.addEventListener("open", resolve, { once: true });
            conexion.addEventListener("error", reject, { once: true });
        });
        const pendientes = new Map();
        const excepciones = [];
        const red = [];
        let responderDialogos = false;
        let id = 0;
        conexion.addEventListener("message", ({ data }) => {
            const mensaje = JSON.parse(data);
            if (mensaje.method === "Runtime.exceptionThrown") {
                excepciones.push(mensaje.params.exceptionDetails.exception?.description || mensaje.params.exceptionDetails.text);
            }
            if (mensaje.method === "Network.responseReceived") {
                const { url, status } = mensaje.params.response;
                if (url.startsWith(base + "/")) red.push({ ruta: new URL(url).pathname, status });
            }
            if (mensaje.method === "Page.javascriptDialogOpening" && responderDialogos) {
                cdp("Page.handleJavaScriptDialog", { accept: true }).catch((error) => excepciones.push(error.message));
            }
            const pendiente = pendientes.get(mensaje.id);
            if (!pendiente) return;
            pendientes.delete(mensaje.id);
            if (mensaje.error) pendiente.reject(Error(mensaje.error.message));
            else pendiente.resolve(mensaje.result);
        });
        const cdp = (method, params = {}) => new Promise((resolve, reject) => {
            pendientes.set(++id, { resolve, reject });
            conexion.send(JSON.stringify({ id, method, params }));
        });
        const js = async (expression) => {
            const resultado = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
            if (resultado.exceptionDetails) throw Error(resultado.exceptionDetails.exception?.description || resultado.exceptionDetails.text);
            return resultado.result.value;
        };
        const hasta = (expresion, contexto) => esperar(() => js(expresion), contexto || expresion);
        const ir = async (ruta) => {
            await cdp("Page.navigate", { url: base + ruta });
            await hasta(`document.readyState === "complete" && location.pathname + location.search === ${JSON.stringify(ruta)}`);
        };
        const click = async (selector) => {
            let punto;
            await esperar(async () => {
                punto = await js(`(() => {
                    const e = document.querySelector(${JSON.stringify(selector)});
                    if (!e || e.disabled || !e.getClientRects().length) return null;
                    e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
                    const r = e.getBoundingClientRect();
                    const x = r.left + r.width / 2, y = r.top + r.height / 2;
                    return e.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
                })()`);
                return punto;
            }, "control clicable " + selector);
            await cdp("Input.dispatchMouseEvent", { ...punto, type: "mousePressed", button: "left", clickCount: 1 });
            await cdp("Input.dispatchMouseEvent", { ...punto, type: "mouseReleased", button: "left", clickCount: 1 });
        };
        const llenar = (selector, valor) => js(`(() => {
            const e = document.querySelector(${JSON.stringify(selector)});
            e.value = ${JSON.stringify(valor)};
            e.dispatchEvent(new Event('input', { bubbles: true }));
            e.dispatchEvent(new Event('change', { bubbles: true }));
        })()`);
        const captura = async (nombre) => {
            await js(`(() => {
                const estilo = document.createElement('style');
                estilo.id = 'qa-proteger-credenciales';
                estilo.textContent = 'input[type=password], input[name=clave], input[name=codigo] { visibility: hidden !important; }';
                document.head.append(estilo);
            })()`);
            try {
                const { data } = await cdp("Page.captureScreenshot", { format: "png" });
                await mkdir(salida, { recursive: true });
                await writeFile(path.join(salida, nombre), Buffer.from(data, "base64"));
            } finally {
                await js("document.querySelector('#qa-proteger-credenciales')?.remove()");
            }
        };
        for (const dominio of ["Runtime", "Page", "Network"]) await cdp(dominio + ".enable");
        await ejecutar({ js, ir, hasta, click, llenar, captura, red, excepciones, cdp,
            aceptarDialogos: () => { responderDialogos = true; },
            ancho: (width, height) => cdp("Emulation.setDeviceMetricsOverride", {
                width, height, deviceScaleFactor: 1, mobile: width < 600
            }) });
    } finally {
        conexion?.close();
        chrome.kill();
    }
}

module.exports = { base, conChrome, salida };
