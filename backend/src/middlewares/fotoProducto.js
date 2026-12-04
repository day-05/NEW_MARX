const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const multer = require("multer");

const carpeta = path.join(require("../config/archivos").uploads, "productos");
const cargar = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10, fieldSize: 8192 }
}).single("foto");

function formato(buffer) {
    if (buffer.length < 16) return null;
    if (buffer.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
        buffer.toString("ascii", 12, 16) === "IHDR") return ["png", "image/png"];
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff &&
        buffer[buffer.length - 2] === 0xff && buffer[buffer.length - 1] === 0xd9) return ["jpg", "image/jpeg"];
    if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.readUInt32LE(4) + 8 === buffer.length &&
        buffer.toString("ascii", 8, 12) === "WEBP" &&
        ["VP8 ", "VP8L", "VP8X"].includes(buffer.toString("ascii", 12, 16))) return ["webp", "image/webp"];
    return null;
}

function conFotoProducto(guardar) {
    return (req, res) => cargar(req, res, async (error) => {
        if (error) {
            const limite = error.code === "LIMIT_FILE_SIZE";
            return res.status(limite ? 413 : 400).json({ ok: false, mensaje: limite ?
                "La fotografía debe pesar como máximo 5 MB." : "El formulario de producto no es válido." });
        }
        if (!req.file) return guardar(req, res);
        const tipo = formato(req.file.buffer);
        if (!tipo || tipo[1] !== req.file.mimetype) {
            return res.status(415).json({ ok: false, mensaje: "Selecciona una fotografía válida en JPG, PNG o WEBP." });
        }
        const archivo = randomUUID() + "." + tipo[0];
        const destino = path.join(carpeta, archivo);
        try {
            await fs.mkdir(carpeta, { recursive: true });
            await fs.writeFile(destino, req.file.buffer, { flag: "wx" });
        } catch {
            return res.status(500).json({ ok: false, mensaje: "No pudimos guardar la fotografía." });
        }
        req.body.imagen_url = "/uploads/productos/" + archivo;
        try {
            await guardar(req, res);
        } finally {
            if (res.statusCode < 200 || res.statusCode >= 300) await fs.unlink(destino).catch(() => {});
        }
    });
}

module.exports = { conFotoProducto, formato };
