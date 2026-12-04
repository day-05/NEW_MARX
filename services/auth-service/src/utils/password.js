const bcrypt = require("bcryptjs");

// ======================================================
// GENERAR HASH DE CONTRASEÑA
// ======================================================
async function generarHash(password) {
    const saltRounds = 10;

    const hash = await bcrypt.hash(password, saltRounds);

    return hash;
}


// ======================================================
// COMPARAR CONTRASEÑA CON HASH
// ======================================================
async function compararPassword(password, hash) {
    return await bcrypt.compare(password, hash);
}


module.exports = {
    generarHash,
    compararPassword
};