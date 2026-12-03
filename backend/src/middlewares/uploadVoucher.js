const multer = require("multer");
const path = require("path");
const fs = require("fs");
// ======================================
// CARPETA DONDE SE GUARDARÁN LOS VOUCHERS
// ======================================
const carpetaVouchers =
    path.join(
        __dirname,
        "../../uploads/vouchers"
    );
// ======================================
// CREAR CARPETA SI NO EXISTE
// ======================================
if (!fs.existsSync(carpetaVouchers)) {
    fs.mkdirSync(
        carpetaVouchers,
        {
            recursive: true
        }
    );
}
// ======================================
// CONFIGURACIÓN DEL ALMACENAMIENTO
// ======================================
const storage =
    multer.diskStorage({
        destination:
            (req, file, cb) => {
                cb(
                    null,
                    carpetaVouchers
                );
            },
        filename:
            (req, file, cb) => {
                const extension =
                    path.extname(
                        file.originalname
                    ).toLowerCase();
                const nombreArchivo =
                    `voucher-${Date.now()}${extension}`;
                cb(
                    null,
                    nombreArchivo
                );
            }
    });
// ======================================
// VALIDAR TIPO DE ARCHIVO
// ======================================
const fileFilter =
    (req, file, cb) => {
        const tiposPermitidos = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];
        if (
            tiposPermitidos.includes(
                file.mimetype
            )
        ) {
            cb(
                null,
                true
            );
        } else {
            cb(
                new Error(
                    "Solo se permiten imágenes JPG, PNG o WEBP."
                )
            );
        }
    };
// ======================================
// CONFIGURACIÓN FINAL
// ======================================
const upload =
    multer({
        storage,
        fileFilter,
        limits: {
            fileSize:
                5 * 1024 * 1024
        }
    });
module.exports = upload;