// Prefijo relativo: el frontend se sirve desde el mismo origen que la API.
const ORIGEN_API_PUBLICA = "";

// Solo archivos incluidos en el sitio: los nuevos registros sin imagen conservan el marcador existente.
const ilustracionesCatalogo = {
    servicios: new Set(`alisado-organico alisado babylights balayage botox-22222 botox-55555555 botox-capilar botox-mujer cejas-555555 corte-de-cabello corte-y-peinado dermaplaning-estetico diagnostico-capilar-estetico diseno-de-cejas-con-henna diseno-de-cejas diseno-personalizado-de-cejas esmaltado-semipermanente evaluacion-estetica-facial exfoliacion-corporal exfoliacion-e-hidratacion-de-pies extensiones-clasicas-de-pestanas extensiones-hibridas-de-pestanas hidratacion-capilar-profunda hidratacion-capilar hidratacion-facial hybrid-brows laminado-de-cejas lavado-y-brushing lifting-de-pestanas-con-tinte lifting-de-pestanas limpieza-facial-profunda limpieza-facial-suave manicure-clasica manicure-spa manicure maquillaje-para-novias maquillaje-social masaje-relajante matizacion-capilar microblading micropigmentacion-de-cejas modelado-de-cejas nail-art-personalizado nanoplastia-capilar nutricion-capilar pedicure-clasica pedicure-con-semipermanente pedicure-spa pedicure perfilado-de-cejas polygel-para-unas powder-brows reconstruccion-capilar retiro-profesional-de-extensiones retoque-de-micropigmentacion retoque-de-raices soft-gel-para-unas tinte-de-cabello tinte-semipermanente tratamiento-capilar tratamiento-facial-personalizado unas-acrilicas volumen-ruso-de-pestanas`.split(" ")),
    productos: new Set(`aceite-capilar-extra-oculto aceite-capilar-extra aceite-capilar aceite-para-cuticulas acondicionador-hidratante base-protectora-de-unas cepillo-angular-para-cejas cepillo-reutilizable-para-pestanas crema-de-peinado-ligera crema-hidratante-facial crema-nutritiva-para-pies crema-reparadora-para-manos esmalte-rosado esmalte-verde espuma-de-limpieza-para-pestanas espuma-limpiadora-suave exfoliante-corporal-de-grano-fino gel-limpiador-facial gel-transparente-para-cejas kit-basico-de-cejas kit-de-cuidado-capilar-en-casa kit-estetico-de-manos lapiz-biselado-para-cejas lima-de-vidrio-para-unas locion-corporal-ligera mascarilla-capilar-hidratante mascarilla-facial-humectante mascarilla-facial mascarilla-nutritiva-de-sellado protector-termico-capilar rizador-de-pestanas serum-facial-hidratante serum-para-puntas shampoo-hidratante-sin-sulfatos shampoo-para-cabello-tratado shampoo-suave top-coat-de-acabado-brillante tratamiento-capilar`.split(" "))
};

function fotoCatalogo(registro, tipo) {
    const ruta = registro.imagen_url ?? registro.imagen;
    if (typeof ruta === "string" && ruta.trim()) {
        try {
            const url = new URL(ruta.trim(), window.location.href);
            const archivo = decodeURIComponent(url.pathname);
            const directorio = "/uploads/" + tipo + "/";
            if (url.origin === window.location.origin && archivo.startsWith(directorio) &&
                /^[\p{L}\p{N}_. -]+\.(?:jpe?g|png|webp|avif|gif)$/iu.test(archivo.slice(directorio.length))) {
                return { src: url.href, referencia: false };
            }
        } catch {
            // Las rutas no válidas se tratan como fotografías sin asignar.
        }
    }
    const nombre = normalizarCatalogo(registro.nombre).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (ilustracionesCatalogo[tipo]?.has(nombre)) {
        return { src: `assets/catalogo/${tipo}/${nombre}.webp`, referencia: false, ilustrativa: true };
    }
    if (tipo === "servicios") {
        const referencia = fotoReferencia(registro);
        if (referencia) return { src: referencia, referencia: true };
    }
    return null;
}

function fotoReferencia(servicio) {
    const nombre = normalizarCatalogo(servicio.nombre);
    if (/\balisad[oa]s?\b/.test(nombre)) return "assets/tratamientos/cabello-despues.webp";
    if (/\b(?:diseno|modelado|perfilado)\b.*\bcejas\b/.test(nombre)) return "assets/tratamientos/cejas-despues-1.webp";
    if (/\bmanicure\b/.test(nombre)) return "assets/salon/estacion-unas.webp";
    return null;
}

function normalizarCatalogo(texto) {
    return String(texto ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function valorCatalogo(valor) {
    if (valor == null || (typeof valor === "string" && !valor.trim())) return null;
    const importe = Number(valor);
    return Number.isFinite(importe) && importe >= 0 ? importe : null;
}

function precioServicio(servicio) {
    const formato = (valor) => "S/ " + Number(valor).toFixed(2);
    if (servicio.modalidad_precio === "DESDE" && valorCatalogo(servicio.precio_desde) !== null) {
        return valorCatalogo(servicio.precio_hasta) !== null
            ? `${formato(servicio.precio_desde)} – ${formato(servicio.precio_hasta)} (referencial)`
            : "Desde " + formato(servicio.precio_desde);
    }
    return valorCatalogo(servicio.precio) === null ? "Previa cotización" : formato(servicio.precio);
}
