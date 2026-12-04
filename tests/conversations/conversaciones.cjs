const { conChrome, salida } = require("../e2e/chrome.cjs");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");

const preguntas = [
    ["Hola, ¿qué servicios ofrecen?", /manicure|balayage|alisado/i],
    ["¿Qué me recomiendas para mi cabello maltratado?", /hidrataci[oó]n capilar/i],
    ["Tengo el cabello seco y se me enreda mucho.", /hidrataci[oó]n capilar/i],
    ["Quiero hacerme las uñas por menos de 50 soles.", /manicure.*30[.,]00/i],
    ["¿Qué puedo comprar con 30 soles?", /tienda|producto/i],
    ["Tengo 100 soles y quiero verme bien para una fiesta.", /S\/ \d+[.,]\d{2}/i],
    ["Recomiéndame dos servicios que pueda realizar en una hora.", /te sugiero.*min/i],
    ["¿Cuánto cuesta el alisado?", /alisado.*250[.,]00/i],
    ["¿Cuánto demora?", /de qu[eé] servicio/i],
    ["¿Tienen algún shampoo para cabello teñido?", /shampoo|cabello/i],
    ["Quiero comprar dos shampoos.", /shampoo.*2 unidades/i],
    ["¿Tienen productos agotados?", /agotad|existencias|sin stock/i],
    ["¿Qué alternativa me recomiendas?", /buscas otra opci[oó]n de producto o tratamiento/i],
    ["Quiero reservar mañana por la tarde.", /tratamiento|servicio/i],
    ["¿Hay disponibilidad el sábado?", /tratamiento|servicio/i],
    ["¿Qué trabajadoras están disponibles?", /trabajadora|asignaci[oó]n|equipo/i],
    ["Quiero cambiar mi cita.", /cambiar|registrada|equipo/i],
    ["¿Dónde puedo ver mi pedido?", /clave privada|seguimiento/i],
    ["¿Cómo puedo pagar?", /pago|adelanto|checkout/i],
    ["¿Dónde encuentro mi carrito?", /mi bolsa|carrito/i],
    ["¿Cuál es el horario de atención?", /09:00.*19:00/],
    ["¿Dónde queda el salón?", /direcci[oó]n|hu[aá]nuco/i],
    ["Kiero aserme las sejas.", /cejas|tratamiento/i],
    ["Cuanto sta el tratamiento pa mi pelo?", /cabello|capilar|tratamiento.*consult/i],
    ["Tengo solo 20 solcitos.", /20[.,]00|presupuesto/i],
    ["Mejor algo más barato.", /presupuesto|precio|monto/i],
    ["No quiero ese producto.", /qu[eé] producto|otra opci[oó]n|selecci[oó]n/i],
    ["¿Recuerdas lo que te dije antes?", /conversaci[oó]n|todav[ií]a|cu[eé]ntame/i],
    ["¿Qué me recomendaste?", /todav[ií]a|conversaci[oó]n|a[uú]n/i],
    ["¿Quién ganó el mundial?", /tratamientos, productos/i],
    ["¿Qué precio tiene el laminado de cejas?", /laminado.*65[.,]00/i],
    ["¿Cuánto tiempo necesito para diseño de cejas?", /diseño.*20 min/i],
    ["¿Cuántos minutos toma el balayage?", /balayage.*150 min/i],
    ["¿Puedo hacerme un diseño de cejas en 25 minutos?", /diseño.*20 min/i],
    ["Solo tengo 10 soles para un peinado.", /presupuesto/i],
    ["Combina algo de cabello y uñas por S/ 85.", /corte.*manicure.*75[.,]00/i],
    ["Quisiera juntar alisado con balayage.", /evaluar|combinaci[oó]n/i],
    ["¿Hay mascarilla capilar hidratante para comprar?", /existencias/i],
    ["Cotiza 2 unidades de shampoo suave por hasta 60 soles.", /shampoo suave.*56[.,]00.*2 unidades/i],
    ["Compraría 100 unidades de shampoo suave.", /entre 1 y 99/i],
    ["Sugiere dos productos para cabello con máximo de 60 soles.", /aceite|shampoo|acondicionador/i],
    ["Recomiéndame un producto facial por S/ 30.", /gel limpiador facial|mascarilla facial/i],
    ["¿Cuánto sale un aceite para cutículas?", /aceite.*16[.,]00/i],
    ["¿Qué cosméticos recomiendas para uñas con 20 soles?", /esmalte|cut[ií]cula|base/i],
    ["¿Qué facilidades de pago manejan?", /adelanto|pago/i],
    ["Deseo hablar con recepción.", /contacto|example\.test/i],
    ["¿Puedo anular mi reserva del viernes?", /cambiar|cancelar|contacta/i],
    ["Me urge seguir mi compra para ver si ya puedo recogerla.", /seguimiento|clave privada/i],
    ["¿Hay algún descuento vigente para cejas?", /promoci[oó]n|descuento/i],
    ["Necesito el mapa de la sede.", /direcci[oó]n|ubicaci[oó]n/i],
    ["¿Me dices a qué hora cierran el estudio?", /09:00.*19:00/],
    ["Tengo 55 soles y de tiempo solo 40 minutos para un tratamiento capilar.", /corte|hidrataci[oó]n/i],
    ["Necesito un tratamiento facial por debajo de 30 soles.", /presupuesto/i],
    ["Busco algo para cabello y también uñas, con 40 soles.", /presupuesto/i],
    ["¿Está libre manicure clásica el 10/01/2030 a las 11:00?", /cruce/i],
    ["¿Está libre manicure clásica el 10/01/2030 a las 13:30?", /disponibilidad.*13:30/i],
    ["Quiero reservar diseño de cejas el 10/01/2030 a las 23:30.", /horario publicado/i],
    ["¿A cuánto está la gasolina?", /tratamientos, productos/i],
    ["Resuelve una ecuación cuadrática porfa.", /tratamientos, productos/i],
    ["Hasta otra, Lía.", /hasta luego|otra visita/i],
];

const conversaciones = [
    [["¿Cuánto cuesta el alisado?", /alisado.*250/i], ["¿Cuánto demora?", /alisado.*120 min/i]],
    [["Recomiéndame algo para cabello seco con 60 soles.", /hidrataci[oó]n/i], ["Ahora tengo 20 soles.", /presupuesto/i], ["Mejor uñas, hasta 40 soles.", /manicure/i]],
    [["Quiero agendar una cita.", /tratamiento/i], ["Manicure clásica.", /fecha/i], ["10/01/2030 a las 11:00", /cruce/i], ["13:30", /disponibilidad.*13:30/i]],
    [["¿Tienen mascarilla capilar hidratante?", /existencias/i], ["¿Qué alternativa me recomiendas?", /te sugiero.*(capilar|shampoo|acondicionador)/i]],
    [["Dispongo de 60 soles para un facial.", /presupuesto/i], ["Ahora tengo 70 soles.", /limpieza facial/i]],
    [["Recomiéndame dos tratamientos de cabello y uñas con 85 soles.", /corte.*manicure/i], ["¿Qué me recomendaste?", /corte.*manicure/is]],
    [["Quiero reservar para manicure clásica.", /fecha/i], ["Olvida todo.", /hola/i], ["¿Cuánto demora?", /de qu[eé] servicio/i]],
    [["Recomiéndame un producto para cabello seco con 33 soles.", /acondicionador/i], ["No quiero ese producto.", /te sugiero|otra opci[oó]n/i]],
    [["Quiero agendar manicure clásica.", /fecha/i], ["10/01/2030", /a qu[eé] hora/i], ["13:30", /disponibilidad.*13:30/i]],
    [["¿Tiene shampoo suave en la tienda?", /shampoo suave/i], ["Quiero dos unidades.", /shampoo suave.*56[.,]00.*2 unidades/i]],
];

function csv(filas) {
    return filas.map((fila) => fila.map((dato) => '"' + String(dato).replaceAll('"', '""') + '"').join(",")).join("\n") + "\n";
}

conChrome(async ({ ancho, ir, hasta, click, llenar, js, excepciones, red }) => {
    const resultados = [];
    for (const [indice, grupo] of [...preguntas.map((p) => [p]), ...conversaciones].entries()) {
        await ancho(indice % 2 ? 390 : 1366, indice % 2 ? 844 : 768);
        await ir("/index.html");
        await click("#lia-boton");
        for (const [pregunta, esperado] of grupo) {
            await llenar("#lia-entrada", pregunta);
            const inicio = Date.now();
            await click("#lia-formulario button[type=submit]");
            await hasta("!document.querySelector('#lia-entrada').disabled && !document.querySelector('#lia-entrada').value");
            const respuesta = await js("Array.from(document.querySelectorAll('#lia-mensajes .lia-asistente')).at(-1)?.textContent || ''");
            resultados.push({ conversacion: indice + 1, pregunta, esperado: esperado.source, respuesta,
                aprobado: esperado.test(respuesta), ms_navegador: Date.now() - inicio });
        }
    }
    const resumen = { preguntas: preguntas.length, conversaciones_multiturno: conversaciones.length,
        aprobadas: resultados.filter((d) => d.aprobado).length, fallidas: resultados.filter((d) => !d.aprobado).length,
        excepciones, errores_http: red.filter((d) => d.status >= 400) };
    const archivo = process.argv.includes("--antes") ? "lia-antes" : "lia-conversaciones";
    await mkdir(salida, { recursive: true });
    await writeFile(path.join(salida, archivo + ".json"), JSON.stringify({ resumen, resultados }, null, 2) + "\n");
    const encabezados = Object.keys(resultados[0]);
    await writeFile(path.join(salida, archivo + ".csv"), csv([encabezados, ...resultados.map((f) => encabezados.map((c) => f[c]))]));
    console.log(resumen);
    if (resumen.fallidas || excepciones.length) process.exitCode = 1;
}).catch((error) => { console.error(error); process.exitCode = 1; });
