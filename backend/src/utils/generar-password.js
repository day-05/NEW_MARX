const { generarHash } = require("./password");

async function main() {

    const password = process.argv[2];

    if (!password) {
        console.log("Debes indicar una contraseña.");
        console.log("Ejemplo:");
        console.log("node src/utils/generar-password.js MiClave123");
        return;
    }

    try {

        const hash = await generarHash(password);

        console.log("");
        console.log("======================================");
        console.log("HASH GENERADO");
        console.log("======================================");
        console.log(hash);
        console.log("======================================");
        console.log("");

    } catch (error) {

        console.error("Error al generar hash:", error);

    }
}

main();