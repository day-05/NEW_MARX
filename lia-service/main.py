import asyncio
import json
import os
from collections import OrderedDict
from contextlib import asynccontextmanager
import re
from time import monotonic
from uuid import UUID

import httpx
import joblib
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, ConfigDict, StringConstraints, field_validator
from typing import Annotated

from agente import responder
from auth_interna import autorizado
from decision import REGLAS, membresias
from entrenar import EVIDENCIA, MODELO

SESIONES_MAX = 500
SESION_TTL = 1800


class Entrada(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mensaje: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
    sesion: UUID
    cliente_verificado: bool = False

    @field_validator("mensaje")
    @classmethod
    def validar_mensaje(cls, mensaje):
        if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", mensaje):
            raise ValueError("El mensaje contiene un carácter de control.")
        return mensaje


class Enlace(BaseModel):
    ruta: str
    etiqueta: str


class Salida(BaseModel):
    respuesta: str
    enlace: Enlace | None


class Diagnostico(Salida):
    traza: dict


@asynccontextmanager
async def ciclo(app):
    app.state.modelo = joblib.load(MODELO)
    app.state.documentos_modelo = json.loads(EVIDENCIA.read_text(encoding="utf-8")).get("entrenamiento") if EVIDENCIA.is_file() else None
    app.state.sesiones = OrderedDict()
    app.state.token = os.environ.get("LIA_INTERNAL_TOKEN", "")
    async with httpx.AsyncClient(base_url=os.environ.get("NEGOCIO_URL", "http://127.0.0.1:3000"),
                                 timeout=5, trust_env=False) as cliente:
        app.state.cliente = cliente
        yield


app = FastAPI(title="LÍA · Motor inteligente", lifespan=ciclo)


def comprobar_token(token, scope):
    if not autorizado(token, app.state.token, scope):
        raise HTTPException(403, "Acceso interno requerido")


async def turno(entrada, laboratorio=False):
    sesiones = app.state.sesiones
    clave = (laboratorio, entrada.sesion)
    ahora = monotonic()
    for ident, (instante, _, bloqueo) in list(sesiones.items()):
        if ahora - instante > SESION_TTL and not bloqueo.locked():
            sesiones.pop(ident)
    if clave not in sesiones:
        if len(sesiones) >= SESIONES_MAX:
            libre = next((i for i, (_, _, b) in sesiones.items() if not b.locked()), None)
            if libre is None:
                raise HTTPException(503, "Sesiones ocupadas")
            sesiones.pop(libre)
        sesiones[clave] = (ahora, {}, asyncio.Lock())
    _, estado, bloqueo = sesiones[clave]
    async with bloqueo:
        sesiones[clave] = (monotonic(), estado, bloqueo)
        sesiones.move_to_end(clave)
        return await responder(entrada.mensaje, estado, app.state.modelo, app.state.cliente,
                               laboratorio=laboratorio, cliente_verificado=entrada.cliente_verificado and not laboratorio,
                               documentos_modelo=app.state.documentos_modelo if laboratorio else None)


@app.get("/health")
async def health():
    return {"ok": True, "modelo": "Regresión logística con TF-IDF"}


@app.post("/chat", response_model=Salida)
async def chat(entrada: Entrada, authorization: Annotated[str | None, Header()] = None):
    comprobar_token(authorization, "POST:/chat")
    salida, _ = await turno(entrada)
    return salida


@app.post("/lab/chat", response_model=Diagnostico)
async def lab_chat(entrada: Entrada, authorization: Annotated[str | None, Header()] = None):
    comprobar_token(authorization, "POST:/lab/chat")
    salida, traza = await turno(entrada, laboratorio=True)
    return {**salida, "traza": traza}


@app.get("/lab/evaluacion")
async def lab_evaluacion(authorization: Annotated[str | None, Header()] = None):
    comprobar_token(authorization, "GET:/lab/evaluacion")
    return {"evaluacion": json.loads(EVIDENCIA.read_text(encoding="utf-8")), "reglas": REGLAS,
            "membresias": [{"x": i / 20, "grados": membresias(i / 20)} for i in range(21)]}
