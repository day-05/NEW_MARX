const assert = require("node:assert/strict");
const https = require("node:https");
const { readFile } = require("node:fs/promises");
const { randomUUID } = require("node:crypto");

const base = "http://127.0.0.1:3090/api";

async function main() {
    async function pedir(ruta, cuerpo, token) {
        const headers = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;
        const r = await fetch(base + ruta, { headers, method: cuerpo ? "POST" : "GET", body: cuerpo ? JSON.stringify(cuerpo) : undefined });
        return { estado: r.status, cuerpo: await r.json() };
    }
    assert.equal((await pedir("/configuracion")).cuerpo.descripcion_hero, "Entorno de desarrollo");
    const password = (process.env.YULISA_DEMO_ADMIN_PASSWORD || process.env.YULISA_DEMO_LOGIN_PASSWORD);
    assert(password);
    const { cuerpo: { token } } = await pedir("/usuarios/login", { email: (process.env.YULISA_DEMO_ADMIN_EMAIL || "admin@example.test"), password });
    const datos = JSON.parse(Buffer.from(token.split(".")[1], "base64url"));
    assert.equal(datos.exp - datos.iat, 1800);
    assert.equal((await pedir("/lia/lab/evaluacion")).estado, 401);
    assert.equal((await pedir("/lia/lab/evaluacion", null, token)).estado, 200);
    assert.equal((await pedir("/lia/chat", { mensaje: "Hola\u0000", sesion: randomUUID() })).estado, 400);
    assert.equal((await pedir("/lia/chat", { mensaje: "Mis citas", sesion: randomUUID(), cliente_verificado: true })).estado, 400);
    const sesion = randomUUID();
    assert.equal((await pedir("/lia/chat", { mensaje: "Quisiera shampoo suave", sesion })).estado, 200);
    assert.match((await pedir("/lia/chat", { mensaje: "¿Cuál es el total?", sesion })).cuerpo.respuesta, /28\.00/);
    assert.match((await pedir("/lia/chat", { mensaje: "¿Cuál es el total?", sesion: randomUUID() })).cuerpo.respuesta, /necesito una selección/);

    const ca = await readFile(".qa-local/tls/ca.pem");
    function solicitar(ruta, certificado) {
        return new Promise((resolve, reject) => https.get(`https://127.0.0.1:3443${ruta}`, { ca: certificado }, r => {
            const resultado = { estado: r.statusCode, autorizado: r.socket.authorized, tls: r.socket.getProtocol() };
            r.resume();
            r.once("end", () => resolve(resultado));
        }).once("error", reject));
    }
    await assert.rejects(solicitar("/index.html"), /certificate/i);
    const resultados = await Promise.all([solicitar("/index.html", ca), solicitar("/api/lia/health", ca)]);
    assert(resultados.every(r => r.estado === 200 && r.autorizado && r.tls.startsWith("TLSv1.")));
    console.log(JSON.stringify({ tls_portal: resultados[0].tls, validacion_ca: true, http_portal: 200, http_api: 200,
        jwt_equipo_segundos: 1800, validacion_nlu: true, sesiones_aisladas: true }));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
