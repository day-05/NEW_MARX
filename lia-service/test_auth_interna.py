import base64
import hmac
import json
import unittest

from auth_interna import autorizado


class TokenInternoTest(unittest.TestCase):
    def token(self, clave="clave-de-prueba", **cambios):
        datos = {"iat": 100, "exp": 130, "iss": "yulisaspa-express", "aud": "yulisaspa-lia", "scope": "POST:/chat", **cambios}
        def codificar(valor):
            return base64.urlsafe_b64encode(valor).decode().rstrip("=")
        cuerpo = ".".join(codificar(json.dumps(p).encode()) for p in ({"alg": "HS256", "typ": "JWT"}, datos))
        firma = codificar(hmac.digest(clave.encode(), cuerpo.encode(), "sha256"))
        return f"Bearer {cuerpo}.{firma}"

    def test_token_restringido_por_firma_audiencia_alcance_y_tiempo(self):
        revisar = lambda token, scope="POST:/chat", ahora=110: autorizado(token, "clave-de-prueba", scope, ahora)
        self.assertTrue(revisar(self.token()))
        self.assertFalse(revisar(self.token("otra-clave-de-prueba")))
        self.assertFalse(revisar(self.token(aud="otro-servicio")))
        self.assertFalse(revisar(self.token(), "POST:/lab/chat"))
        self.assertFalse(revisar(self.token(), ahora=130))
        self.assertFalse(revisar(self.token(iat=120, exp=150)))
        self.assertFalse(revisar(self.token(exp=160)))
        self.assertFalse(revisar("Bearer formato.invalido"))
