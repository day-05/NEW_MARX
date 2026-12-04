const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

async function main() {
    const publicDir = path.resolve(__dirname, '../../frontend/public');
    const origen = 'http://127.0.0.1:3090';
    const contexto = { window: { location: { href: origen + '/index.html', origin: origen } }, URL };
    vm.createContext(contexto);
    vm.runInContext(fs.readFileSync(path.join(publicDir, 'js/catalogo-publico.js'), 'utf8'), contexto);
    const foto = (registro, tipo) => vm.runInContext(`fotoCatalogo(${JSON.stringify(registro)}, ${JSON.stringify(tipo)})`, contexto);
    const archivos = vm.runInContext('Object.entries(ilustracionesCatalogo).flatMap(([tipo, nombres]) => [...nombres].map(nombre => `assets/catalogo/${tipo}/${nombre}.webp`))', contexto);
    assert.equal(archivos.length, 101);
    for (const archivo of archivos) assert.ok(fs.existsSync(path.join(publicDir, archivo)), archivo);
    for (const [tipo, cantidad] of [['servicios', 54], ['productos', 36]]) {
        const respuesta = await fetch(origen + '/api/' + tipo);
        assert.equal(respuesta.status, 200);
        const registros = (await respuesta.json()).datos;
        assert.equal(registros.length, cantidad);
        for (const registro of registros) {
            const imagen = foto(registro, tipo);
            assert.equal(imagen?.ilustrativa, true, registro.nombre);
            assert.ok(fs.existsSync(path.join(publicDir, imagen.src)), registro.nombre);
        }
    }
    assert.equal(foto({ nombre: 'Un producto recién creado' }, 'productos'), null);
    assert.equal(foto({ nombre: 'Shampoo suave', imagen_url: '/uploads/productos/mi-foto.webp' }, 'productos').src,
        origen + '/uploads/productos/mi-foto.webp');
    assert.equal(foto({ nombre: 'Shampoo suave', imagen_url: 'https://otro.test/foto.webp' }, 'productos').ilustrativa, true);
    console.log('54 servicios y 36 productos con ilustraciones locales; fotografías subidas tienen prioridad.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
