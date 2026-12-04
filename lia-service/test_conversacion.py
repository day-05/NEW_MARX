# -*- coding: utf-8 -*-
"""Regresión de la conversación real informada por la usuaria."""
import unittest
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import joblib

import agente
from decision import Item

RAIZ = Path(__file__).resolve().parent
AHORA = datetime(2026, 12, 3, 10, 0, tzinfo=ZoneInfo("America/Lima"))

SERVICIOS = [
    (3001, "Manicure clasica", 3000, 35, "Limado y esmaltado de unas."),
    (3002, "Pedicure spa", 5000, 50, "Arreglo y esmaltado de unas de los pies."),
    (3003, "Diseno de cejas", 2500, 20, "Perfilado personalizado de cejas."),
    (3004, "Laminado de cejas", 6500, 45, "Peinado y definicion de cejas."),
    (3005, "Limpieza facial suave", 6500, 45, "Limpieza cosmetica e hidratacion facial."),
    (3006, "Hidratacion capilar", 5500, 40, "Tratamiento cosmetico para cabello seco."),
    (3007, "Corte y peinado", 4500, 35, "Corte y acabado para cabello."),
    (3008, "Balayage", 18000, 150, "Coloracion parcial del cabello."),
    (3009, "Tinte semipermanente", 9000, 90, "Coloracion temporal del cabello."),
]
PRODUCTOS = [
    (1, "Shampoo suave", 2800, 0, "Limpieza diaria para cabello.", True),
    (2, "Acondicionador hidratante", 3200, 0, "Cuidado para cabello seco.", True),
    (4, "Mascarilla capilar hidratante", 3600, 0, "Cuidado para cabello seco.", False),
    (7, "Aceite para cuticulas", 1600, 0, "Cuidado cosmetico de unas.", True),
    (8, "Base protectora de unas", 1900, 0, "Base para esmaltado.", True),
]


class NegocioFalso:
    def __init__(self, cliente, traza):
        self.traza = traza

    async def catalogo(self, producto=False):
        if producto:
            return [Item(i, n, c, m, d, s) for i, n, c, m, d, s in PRODUCTOS]
        return [Item(i, n, c, m, d, None) for i, n, c, m, d in SERVICIOS]

    async def configuracion(self):
        return {"horario": "09:00 - 20:00", "direccion": "Av. Demo 123", "telefono": "999888777"}

    async def disponibilidad(self, items, fecha, hora):
        return True

    async def cotizar(self, items, cantidad):
        return items


class ConversacionTest(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        cls.modelo = joblib.load(RAIZ / "modelo.joblib")
        cls._negocio_real = agente.Negocio
        agente.Negocio = NegocioFalso

    @classmethod
    def tearDownClass(cls):
        agente.Negocio = cls._negocio_real

    async def conversar(self, mensajes):
        estado = {}
        salidas = []
        for mensaje in mensajes:
            salida, traza = await agente.responder(mensaje, estado, self.modelo, None, ahora=AHORA)
            salidas.append((mensaje, salida, traza))
        return salidas

    async def test_saludo_con_consulta_de_unas(self):
        (_, salida, traza), = await self.conversar(["Hola, buenos días, ¿para las uñas?"])
        self.assertEqual(traza["objetivo"], "servicios")
        self.assertTrue(salida["respuesta"].startswith("¡Buenos días!"))
        self.assertIn("manos o para los pies", salida["respuesta"])
        self.assertIn("Manicure", salida["respuesta"])
        self.assertIn("Pedicure", salida["respuesta"])

    async def test_aclaracion_pies_lleva_a_pedicure(self):
        salidas = await self.conversar(["Hola, buenos días, ¿para las uñas?", "Para los pies."])
        respuesta = salidas[-1][1]["respuesta"]
        self.assertIn("Pedicure", respuesta)
        self.assertNotIn("esmalte", respuesta.lower())
        self.assertNotIn("aceite", respuesta.lower())

    async def test_pediquiur_se_reconoce(self):
        salidas = await self.conversar(["Sí, quiero para pediquiur."])
        self.assertIn("Pedicure", salidas[-1][1]["respuesta"])

    async def test_hora_fuera_de_horario(self):
        salidas = await self.conversar(["Manicure clasica.", "¿Tiene libre a las 11 pm?"])
        self.assertIn("fuera del horario", salidas[-1][1]["respuesta"])

    async def test_reserva_interpreta_tres_de_la_tarde(self):
        salidas = await self.conversar(["Manicure clasica.", "Para mañana.", "3 de la tarde."])
        salida = salidas[-1][1]
        self.assertIn("15:00", salida["respuesta"])
        self.assertTrue(salida["enlace"]["ruta"].startswith("reservar.html?"))

    async def test_no_repite_la_misma_pregunta(self):
        salidas = await self.conversar(["Quiero reservar manicure clasica.", "manicure clasica"])
        primera, segunda = salidas[0][1]["respuesta"], salidas[1][1]["respuesta"]
        self.assertNotEqual(primera, segunda)
        self.assertIn("Sigo con", segunda)

    async def test_todo_para_el_cabello_lista_el_grupo(self):
        salidas = await self.conversar(["Todo para el cabello."])
        respuesta = salidas[-1][1]["respuesta"]
        for nombre in ("Hidratacion capilar", "Corte y peinado", "Balayage", "Tinte semipermanente"):
            self.assertIn(nombre, respuesta)


if __name__ == "__main__":
    unittest.main()
