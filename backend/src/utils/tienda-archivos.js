const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const { formato } = require("../middlewares/fotoProducto");

function crearArchivosTienda(carpeta = require("../config/archivos").tienda) {
    const configuracion = path.join(carpeta, "yape.json");
    const comprobantes = path.join(carpeta, "comprobantes");

    async function leerAjustesYape() {
        try {
            return JSON.parse(await fs.readFile(configuracion, "utf8"));
        } catch (error) {
            if (error.code === "ENOENT") return null;
            throw error;
        }
    }

    async function leerYape() {
        const datos = await leerAjustesYape();
        return datos && /^9\d{8}$/.test(datos.numero) &&
            typeof datos.titular === "string" && Boolean(datos.titular.trim()) &&
            ["image/jpeg", "image/png", "image/webp"].includes(datos.tipo) &&
            typeof datos.imagen === "string" && datos.imagen.length > 0 ? datos : null;
    }

    async function guardarYape(ajustes) {
        await fs.mkdir(carpeta, { recursive: true });
        const temporal = path.join(carpeta, randomUUID() + ".tmp");
        try {
            await fs.writeFile(temporal, JSON.stringify(ajustes), { flag: "wx", mode: 0o600 });
            await fs.rename(temporal, configuracion);
        } finally {
            await fs.unlink(temporal).catch(() => {});
        }
    }

    function validarImagen(file) {
        const tipo = file && formato(file.buffer);
        return tipo && tipo[1] === file.mimetype ? tipo : null;
    }

    function claveComprobante(file, extension) {
        return createHash("sha256").update(file.buffer).digest("hex") + "." + extension;
    }

    function rutaComprobante(clave) {
        if (!/^[a-f0-9]{64}\.(jpg|png|webp)$/.test(clave)) throw new Error("Clave de comprobante no válida");
        return path.join(comprobantes, clave);
    }

    async function guardarComprobante(clave, buffer) {
        const destino = rutaComprobante(clave);
        await fs.mkdir(comprobantes, { recursive: true });
        const temporal = path.join(comprobantes, randomUUID() + ".tmp");
        try {
            await fs.writeFile(temporal, buffer, { flag: "wx", mode: 0o600 });
            await fs.rename(temporal, destino);
        } finally {
            await fs.unlink(temporal).catch(() => {});
        }
    }

    return { leerYape, leerAjustesYape, guardarYape, validarImagen, claveComprobante, guardarComprobante, rutaComprobante };
}

module.exports = { crearArchivosTienda };
