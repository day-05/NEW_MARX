"""Categorías de navegación y presentación del catálogo de negocio."""
import re

from nlp import normalizar


def categoria(texto):
    texto = normalizar(texto)
    if re.search(r"\b(pies|pie|pedicure)\b", texto):
        return "Pedicure y cuidado de pies"
    for nombre, patron in (
        ("Manicure y uñas", r"unas|manicure|cuticulas|esmalte"),
        ("Cabello", r"cabello|pelo|capilar|corte|tinte|balayage|alisado|botox"),
        ("Cejas", r"cejas?|laminado"),
        ("Pestañas", r"pestanas|lifting"),
        ("Tratamientos faciales", r"facial|faciales|rostro|cara"),
        ("Bienestar", r"bienestar|masaje|corporal"),
        ("Maquillaje", r"maquillaje|novias?|social"),
    ):
        if re.search(rf"\b(?:{patron})\b", texto):
            return nombre
    return None


def categoria_item(item):
    return categoria(item.categoria_catalogo or "") or categoria(item.nombre) or categoria(item.descripcion) or "Otros servicios de belleza"


def ambigua_manos_pies(texto):
    """Detecta «uñas» sin señalar manos ni pies, para pedir la aclaración."""
    texto = normalizar(texto)
    if not re.search(r"\b(?:unas|unitas|nails)\b", texto):
        return False
    return not re.search(r"\b(?:manos?|manicure|manicura|dedos|pies?|pedicure|pedicura)\b", texto)


def presentar(items, producto=False):
    grupos = {}
    for item in items:
        nombre = item.categoria_catalogo if producto and item.categoria_catalogo else categoria_item(item)
        grupos.setdefault(nombre, []).append(item)
    bloques = []
    for nombre, opciones in grupos.items():
        lineas = [nombre]
        for item in opciones:
            detalle = f"• {item.nombre} · {item.precio_visible()}"
            if not producto:
                detalle += f" · {item.minutos} min"
            lineas.append(detalle)
        bloques.append("\n".join(lineas))
    return "\n\n".join(bloques) or "No aparecen opciones activas de esta categoría en el catálogo."
