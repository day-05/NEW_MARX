const { execFile } = require("node:child_process");
const { unlink } = require("node:fs/promises");
const path = require("node:path");
const { promisify } = require("node:util");
const archivos = require("../src/config/archivos");

const ejecutar = promisify(execFile);

module.exports = async function limpiarVoucherDemo(url) {
    const nombre = /^\/uploads\/vouchers\/([a-f0-9-]{36}\.png)$/.exec(url || "")?.[1];
    if (!nombre) return;

    if (process.env.YULISA_QA_DOCKER === "1") {
        await ejecutar("docker", ["compose", "-p", "yulisaspa-integracion", "--env-file", ".env.demo",
            "exec", "-T", "backend", "rm", "-f", `/app/backend/.demo-data/uploads/vouchers/${nombre}`],
        { cwd: path.resolve(__dirname, "../..") });
        return;
    }

    await unlink(path.join(archivos.uploads, "vouchers", nombre));
};
