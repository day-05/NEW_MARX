const multer = require("multer");
const { formato } = require("./fotoProducto");

const cargar = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 3, fieldSize: 1024 }
}).single("voucher");

module.exports = function recibirVoucher(req, res, next) {
    cargar(req, res, (error) => {
        if (error) {
            const limite = error.code === "LIMIT_FILE_SIZE";
            return res.status(limite ? 413 : 400).json({
                ok: false, mensaje: limite ? "El comprobante debe pesar como máximo 5 MB." : "El formulario del adelanto no es válido."
            });
        }
        if (req.file) {
            const tipo = formato(req.file.buffer);
            if (!tipo || tipo[1] !== req.file.mimetype) {
                return res.status(415).json({ ok: false, mensaje: "Adjunta una imagen JPG, PNG o WEBP válida." });
            }
            req.file.extension = tipo[0];
        }
        next();
    });
};
