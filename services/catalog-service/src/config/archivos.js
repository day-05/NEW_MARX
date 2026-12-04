const path = require("node:path");

const raiz = path.join(__dirname, "../..");
const carpetaDemo = process.env.YULISA_DATA_DIR
    ? path.resolve(raiz, process.env.YULISA_DATA_DIR)
    : raiz;

module.exports = {
    uploads: path.join(carpetaDemo, "uploads"),
    tienda: path.join(carpetaDemo, ".tienda")
};
