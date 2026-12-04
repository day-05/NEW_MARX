import heapq
import time
from dataclasses import dataclass
from itertools import combinations, product

from nlp import categorias_de, normalizar

PESOS = {"compatibilidad": .40, "presupuesto": .20, "preferencias": .15,
         "disponibilidad": .15, "duracion": .10}
REGLAS = {
    "R1": {"prioridad": 100, "origen": "negocio", "condicion": "costo acumulado supera presupuesto",
           "consecuencia": "descartar", "explicacion": "El monto indicado es un límite obligatorio."},
    "R2": {"prioridad": 95, "origen": "negocio", "condicion": "existencias insuficientes",
           "consecuencia": "descartar", "explicacion": "La tienda debe poder cotizar todas las unidades solicitadas."},
    "R3": {"prioridad": 90, "origen": "propuesta académica", "condicion": "alisado y coloración juntos",
           "consecuencia": "derivar", "explicacion": "El estudio debe evaluar esta combinación antes de agendarla."},
    "R4": {"prioridad": 85, "origen": "requisito de la clienta", "condicion": "duración supera el tiempo disponible",
           "consecuencia": "descartar", "explicacion": "La duración acumulada debe caber en el tiempo indicado."},
    "R5": {"prioridad": 50, "origen": "propuesta académica", "condicion": "cabello seco e hidratación en el catálogo",
           "consecuencia": "favorecer", "explicacion": "Se prioriza la finalidad cosmética de hidratación declarada."},
    "R6": {"prioridad": 80, "origen": "negocio", "condicion": "agenda consultada con horario ocupado",
           "consecuencia": "descartar", "explicacion": "Solo se sugiere ese horario si la operación de agenda lo permite."},
    "R7": {"prioridad": 99, "origen": "negocio", "condicion": "uno o más tratamientos tienen precio por determinar",
           "consecuencia": "derivar", "explicacion": "Un mínimo o rango referencial no garantiza un importe de reserva."},
}


@dataclass(frozen=True)
class Item:
    id: int
    nombre: str
    costo: int | None
    minutos: int
    descripcion: str
    stock: bool | None
    modalidad_precio: str = "FIJO"
    precio_desde: int | None = None
    precio_hasta: int | None = None
    categoria_catalogo: str | None = None

    @property
    def categoria(self):
        etiquetas = (categorias_de(normalizar(self.categoria_catalogo)) if self.categoria_catalogo else []) or (
            categorias_de(normalizar(self.nombre + " " + self.descripcion)))
        return etiquetas[0] if etiquetas else "otros"

    @property
    def referencia(self):
        return self.precio_desde if self.modalidad_precio == "DESDE" else self.costo

    def precio_visible(self):
        if self.modalidad_precio == "COTIZACION" or self.referencia is None:
            return "Previa cotización"
        if self.modalidad_precio == "DESDE":
            minimo = f"S/ {self.precio_desde / 100:.2f}"
            return (f"{minimo} a S/ {self.precio_hasta / 100:.2f} (rango referencial)"
                    if self.precio_hasta is not None else "Desde " + minimo + " (referencial)")
        return f"S/ {self.costo / 100:.2f}"


def membresias(x):
    return [max(0, 1 - abs(x - centro) / .5) for centro in (0, .5, 1)]


def inferir(holgura):
    fuerzas = membresias(holgura)
    centros = (.2, .5, .8)
    universo = [i / 100 for i in range(101)]
    agregado = [max(min(fuerza, max(0, 1 - abs(x - centro) / .2))
                    for fuerza, centro in zip(fuerzas, centros)) for x in universo]
    return {"entrada": holgura, "grados": dict(zip(("justa", "moderada", "amplia"), fuerzas)),
            "mamdani": sum(x * y for x, y in zip(universo, agregado)) / sum(agregado),
            "sugeno": sum(f * c for f, c in zip(fuerzas, centros)) / sum(fuerzas)}


def incompatible(items):
    nombres = [normalizar(item.nombre) for item in items]
    return len(nombres) > 1 and any("alisado" in n for n in nombres) and any(
        termino in n for n in nombres for termino in ("tinte", "balayage", "coloracion"))


def evaluar(items, estado, cantidad=1, disponible=None, cantidades=None, *, detalle=False):
    referencias = [item.referencia for item in items]
    unidades = [cantidades.get(item.id, cantidad) if cantidades else cantidad for item in items]
    costo_minimo = sum(valor * n for valor, n in zip(referencias, unidades) if valor is not None)
    costo = costo_minimo if all(valor is not None for valor in referencias) else None
    minutos = sum(item.minutos for item in items)
    presupuesto = estado.get("presupuesto")
    limite = estado.get("minutos")
    reglas = []
    if presupuesto is not None and costo_minimo > presupuesto:
        reglas.append("R1")
    if any(item.stock is False for item in items):
        reglas.append("R2")
    if incompatible(items):
        reglas.append("R3")
    if limite is not None and minutos > limite:
        reglas.append("R4")
    if disponible is False:
        reglas.append("R6")
    if costo is None or any(item.modalidad_precio != "FIJO" for item in items):
        reglas.append("R7")
    preferidas = set(estado.get("preferencias", []))
    coincidencias = len(preferidas.intersection(item.categoria for item in items))
    cobertura = coincidencias / len(preferidas) if preferidas else 1
    hidratacion = estado.get("estado_capilar") == "seco" and any(
        "hidrat" in normalizar(item.nombre + " " + item.descripcion) for item in items)
    alisar = estado.get("objetivo_estetico") == "alisar"
    ajuste = 1 if not (estado.get("estado_capilar") or alisar) or hidratacion else .5
    if alisar:
        ajuste = 1 if any("alisado" in normalizar(item.nombre) for item in items) else .5
    if hidratacion:
        reglas.append("R5")
    holgura_presupuesto = (max(0, 1 - costo / presupuesto) if presupuesto else 0) if presupuesto is not None and costo is not None else None
    holgura_tiempo = (max(0, 1 - minutos / limite) if limite else 0) if limite is not None else None
    difusa_presupuesto = inferir(holgura_presupuesto) if holgura_presupuesto is not None else None
    difusa_tiempo = inferir(holgura_tiempo) if holgura_tiempo is not None else None
    criterios = {
        "compatibilidad": ajuste,
        "presupuesto": difusa_presupuesto["mamdani"] if difusa_presupuesto else .5,
        "preferencias": cobertura,
        "disponibilidad": float(disponible) if disponible is not None else .5,
        "duracion": difusa_tiempo["sugeno"] if difusa_tiempo else (1 / (1 + minutos / 60) if estado.get("rapidez") else .5),
    }
    factible = not any(r != "R5" for r in reglas)
    estado_precio = ("requiere_cotizacion" if costo is None else "estimada") if "R7" in reglas else "fijo"
    resultado = {"ids": [item.id for item in items], "nombres": [item.nombre for item in items], "unidades": unidades, "costo_centimos": costo,
            "minutos": minutos, "criterios": criterios, "reglas": reglas, "factible": factible,
            "estado_precio": estado_precio, "precios": [item.precio_visible() for item in items],
            "difusa": {"presupuesto": difusa_presupuesto, "tiempo": difusa_tiempo},
            "utilidad": sum(PESOS[c] * v for c, v in criterios.items()) if factible else None}
    if detalle:
        resultado["entradas_criterios"] = {
            "compatibilidad": {"cabello": estado.get("estado_capilar"), "objetivo_estetico": estado.get("objetivo_estetico"),
                                "coincide_hidratacion": hidratacion},
            "presupuesto": {"costo_centimos": costo, "limite_centimos": presupuesto, "holgura": holgura_presupuesto},
            "preferencias": {"coincidencias": coincidencias, "solicitadas": len(preferidas)},
            "disponibilidad": {"verificada": disponible, "stock_por_item": [item.stock for item in items]},
            "duracion": {"minutos": minutos, "limite": limite, "holgura": holgura_tiempo, "rapidez": bool(estado.get("rapidez"))},
        }
    return resultado


def buscar(items, objetivos, estado, algoritmo, detalle=False):
    inicio = time.perf_counter()
    # Cada transición cubre una categoría pendiente con un servicio.
    por_categoria = {cat: [item for item in items if item.categoria == cat and item.modalidad_precio == "FIJO" and item.costo is not None]
                     for cat in objetivos}
    if not all(por_categoria.values()):
        return {"algoritmo": algoritmo, "solucion": None, "explorados": 0, "estados": [],
                "ms": (time.perf_counter() - inicio) * 1000}
    minimos = {cat: min(item.costo for item in opciones) for cat, opciones in por_categoria.items()}
    cola = [(sum(minimos.values()), 0, (), ())]
    visitados = []
    pasos = []
    solucion = None
    def nodo(indices, g, prioridad):
        h = sum(minimos[cat] for cat in objetivos[len(indices):])
        return {"ids": indices, "g": g, "h": h, "f": g + h, "prioridad": prioridad}

    while cola:
        prioridad, costo, indices, elegidos = heapq.heappop(cola)
        visitados.append({"ids": indices, "g": costo, "prioridad": prioridad})
        paso = {"nodo": nodo(indices, costo, prioridad), "generados": []} if detalle and len(pasos) < 30 else None
        nivel = len(elegidos)
        if nivel == len(objetivos):
            solucion = {"ids": indices, "costo_centimos": costo}
            if detalle:
                solucion.update(utilidad=evaluar(elegidos, estado)["utilidad"], nombres=[item.nombre for item in elegidos])
        for item in por_categoria[objetivos[nivel]] if not solucion else ():
            siguientes = (*elegidos, item)
            valor = evaluar(siguientes, estado)
            g = costo + item.costo
            h = sum(minimos[cat] for cat in objetivos[nivel + 1:])
            prioridad_hijo = g + h if algoritmo == "A*" else h
            camino = (*indices, item.id)
            if paso is not None:
                paso["generados"].append({**nodo(camino, g, prioridad_hijo), "nombre": item.nombre,
                                          "reglas": valor["reglas"], "aceptado": valor["factible"]})
            if valor["factible"]:
                heapq.heappush(cola, (prioridad_hijo, g, camino, siguientes))
        if paso is not None:
            paso.update(abierta=[nodo(ids, g, p) for p, g, ids, _ in heapq.nsmallest(12, cola)], total_abierta=len(cola),
                        cerrada=[nodo(n["ids"], n["g"], n["prioridad"]) for n in visitados])
            pasos.append(paso)
        if solucion:
            break
    resultado = {"algoritmo": algoritmo, "solucion": solucion, "explorados": len(visitados), "estados": visitados[:30],
                 "ms": (time.perf_counter() - inicio) * 1000}
    if detalle:
        resultado.update(objetivos=objetivos, minimos=minimos, pasos=pasos)
    return resultado


def recomendar(items, estado, *, producto=False, elegidos=(), grupos=(), cantidades=None, detalle=False):
    cantidad = estado.get("cantidad", 1) if producto else 1
    preferencias = estado.get("preferencias", [])
    combinar = bool(cantidad == 1 and (estado.get("combinar") or len(elegidos) > 1
                                      or not producto and len(preferencias) > 1))
    if grupos:
        candidatos = product(*grupos)
    elif elegidos:
        candidatos = [tuple(elegidos)]
    elif combinar:
        candidatos = (par for par in combinations(items, 2)
                      if len(preferencias) < 2 or set(preferencias[:2]) == {i.categoria for i in par})
    else:
        candidatos = ((i,) for i in items)
    descartadas = {tuple(ids) for ids in estado.get("combinaciones_descartadas", [])} if producto else set()
    alternativas = [evaluar(grupo, estado, cantidad, True if producto and all(i.stock for i in grupo) else None, cantidades, detalle=detalle)
                    for grupo in candidatos if len({i.id for i in grupo}) == len(grupo)
                    and tuple(sorted(i.id for i in grupo)) not in descartadas
                    and (elegidos or not preferencias or all(i.categoria in preferencias for i in grupo))]
    seleccion = max((a for a in alternativas if a["factible"]),
                    key=lambda a: (a["utilidad"], -a["costo_centimos"]), default=None)
    busquedas = [buscar(items, preferencias[:2], estado, algoritmo, detalle) for algoritmo in ("Greedy", "A*")
                 if not producto and combinar and len(preferencias) == 2 and not elegidos]
    return seleccion, alternativas, busquedas
