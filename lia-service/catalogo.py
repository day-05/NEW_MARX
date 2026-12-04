"""Resolución de menciones contra servicios y productos activos."""
import re
from dataclasses import dataclass

from nlp import normalizar

ALIAS = {
    "champu": "shampoo", "champues": "shampoo", "shampoos": "shampoo",
    "acondicionadores": "acondicionador", "mascarillas": "mascarilla", "aceites": "aceite",
    "esmaltes": "esmalte", "manicuria": "manicure", "pedicuria": "pedicure",
    "btox": "botox", "btx": "botox", "semi permanente": "semipermanente", "semi perm": "semipermanente",
    "ceja": "cejas", "pestana": "pestanas", "laminacion": "laminado",
    "lavado y cepillado": "lavado y brushing",
}
ALIAS_RE = re.compile(r"\b(?:" + "|".join(map(re.escape, sorted(ALIAS, key=len, reverse=True))) + r")\b")
CONECTORES = frozenset("a al con de del el en la las lo los o para y un una mi me su sus que se".split())
GENERICAS = frozenset(
    "cabello pelo capilar cejas pestanas rostro facial faciales corporal manos pies unas accesorios "
    "tratamiento tratamientos servicio servicios producto productos cuidado belleza estudio".split()
)
RUIDO = frozenset(
    "hola buenas dias por favor gracias tiene tienen cuenta cuentan hay hacen realizan ofrecen existe busca "
    "quiero quisiera gustaria necesito puedo interesa cuanto cual precio costos cuesta sale demora dura duracion "
    "stock disponible disponibilidad agenda cita turno reservar agendar recomiendas recomienda recomiendame sugieres "
    "compara comparar diferencia versus vs contra entre mejor ahora manana horas minutos tiempo caracteristicas "
    "descripcion propiedades sirve confirmar primero segundos mas presupuesto maximo consulta dime cuesta venden conseguir "
    "recuerda trataban hacen disponible libres tiene tienen tienen cuales distribuyen estudio tienda cuesta precios importe vale compra "
    "sale agendado oferta cobro dias hora cuando soles s es esto eso ella ese esa misma mismo hacer haz busca".split()
)
TERMINOS_CATEGORIA = GENERICAS | frozenset("manicure pedicure bienestar maquillaje social".split())
ENFASIS = re.compile(r"\b(?:todo(?:s|as)?|categorias?|tipos|opciones|listad[oa])\b")


def claves(texto):
    texto = ALIAS_RE.sub(lambda p: ALIAS[p[0]], normalizar(texto))
    return tuple(re.findall(r"[a-z0-9]+", texto))


def significativas(tokens):
    return tuple(t for t in tokens if t not in CONECTORES)


@dataclass
class Resolucion:
    elegidos: list
    opciones: list
    metodos: list

    def traza(self):
        def fichas(items):
            return [{"id": item.id, "nombre": item.nombre} for item in items]

        return {"metodos": self.metodos, "elegidos": fichas(self.elegidos), "opciones": fichas(self.opciones)}


def _resultado(coincidencias):
    """Conserva tramos máximos y deja los empates del mismo tramo para aclaración."""
    por_tramo = {}
    for inicio, fin, item, fuerza in sorted(coincidencias, key=lambda x: (x[0], -x[1])):
        if any(a <= inicio and fin <= b and (a, b) != (inicio, fin) for a, b, _, _ in coincidencias):
            continue
        candidatos = por_tramo.setdefault((inicio, fin), [])
        candidatos.append((item, fuerza))
    elegidos, opciones, metodos = {}, {}, set()
    for candidatos in por_tramo.values():
        mejor = max(f for _, f in candidatos)
        grupo = {item.id: item for item, fuerza in candidatos if fuerza == mejor}
        destino = elegidos if len(grupo) == 1 else opciones
        destino.update(grupo)
        metodos.add("nombre_normalizado_o_alias" if mejor == 2 else "edicion_controlada")
    return Resolucion(list(elegidos.values()), list(opciones.values()), sorted(metodos))


def _cercana(a, b):
    if min(len(a), len(b)) < 4 or abs(len(a) - len(b)) > 1 or a[0] != b[0]:
        return False
    if len(a) == len(b):
        dif = [i for i, (x, y) in enumerate(zip(a, b)) if x != y]
        return len(dif) == 1 or (len(dif) == 2 and dif[1] == dif[0] + 1 and a[dif[0]:dif[1] + 1] == b[dif[0]:dif[1] + 1][::-1])
    corta, larga = sorted((a, b), key=len)
    return any(corta == larga[:i] + larga[i + 1:] for i in range(len(larga)))


def resolver_menciones(texto, catalogo, *, contexto=()):
    crudo = claves(texto)
    indices = [i for i, token in enumerate(crudo) if token not in CONECTORES]
    mensaje = tuple(crudo[i] for i in indices)
    if not mensaje:
        return Resolucion([], [], [])
    nombres = [(item, significativas(claves(re.sub(r"\s+\d{3,}$", "", item.nombre)))) for item in catalogo]
    coincidencias = []
    # Solo se admite una edición por nombre y se exige que el resto de palabras coincida.
    for item, nombre in nombres:
        if not nombre or set(nombre) <= GENERICAS:
            continue
        for inicio in range(len(mensaje) - len(nombre) + 1):
            ventana = mensaje[inicio:inicio + len(nombre)]
            if ventana == nombre:
                coincidencias.append((inicio, inicio + len(nombre), item, 2))
            elif len(nombre) > 1 or len(nombre[0]) >= 6:
                distintas = [(original, entrada) for original, entrada in zip(nombre, ventana) if original != entrada]
                if len(distintas) == 1 and _cercana(*distintas[0]):
                    coincidencias.append((inicio, inicio + len(nombre), item, 1))
    if coincidencias:
        inicios = {a for a, _, _, _ in coincidencias}
        validas = []
        familias = {"shampoo", "mascarilla", "acondicionador", "aceite", "esmalte", "kit", "crema", "gel"}
        for a, b, item, calidad in coincidencias:
            cruce = indices[b - 1] + 1
            if (b == len(mensaje) or b in inicios or mensaje[b] in RUIDO | familias or mensaje[b].isdecimal()
                    or crudo[cruce] in {"a", "y", "o", "en"}):
                validas.append((a, b, item, calidad))
        if validas:
            return _resultado(validas)

    palabras = tuple(t for t in mensaje if t not in RUIDO and not t.isdecimal())
    if not palabras or set(palabras) <= TERMINOS_CATEGORIA or ENFASIS.search(texto):
        return Resolucion([], [], [])
    escritos = set(palabras)
    opciones = [item for item, nombre in nombres if escritos <= set(nombre)]
    if not opciones and len(palabras) == 2 and len(palabras[0]) >= 3:
        prefijo, ancla = palabras
        opciones = [item for item, nombre in nombres if ancla in nombre and any(
            t.startswith(prefijo) and 2 * len(prefijo) >= len(t) for t in nombre if t != ancla)]
    contextual = [item for item in opciones if item.id in contexto]
    if contextual:
        opciones = contextual
    if len(opciones) == 1:
        return Resolucion(opciones, [], ["fragmento_distintivo"])
    return Resolucion([], opciones, ["fragmento_ambiguo"] if opciones else [])
