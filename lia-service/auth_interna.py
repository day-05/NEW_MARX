"""Verificador del JWT acotado que emite Express para cada ruta de LÍA."""
import base64
import hmac
import json
from time import time


def _decodificar(segmento):
    return json.loads(base64.b64decode(segmento + "=" * (-len(segmento) % 4), altchars=b"-_", validate=True))


def autorizado(authorization, secreto, scope, ahora=None):
    if not secreto or not authorization or len(authorization) > 1024 or not authorization.startswith("Bearer "):
        return False
    try:
        encabezado, cuerpo, firma = authorization[7:].split(".")
        esperado = hmac.digest(secreto.encode(), f"{encabezado}.{cuerpo}".encode("ascii"), "sha256")
        canonica = base64.urlsafe_b64encode(esperado).decode().rstrip("=")
        if not hmac.compare_digest(canonica, firma) or _decodificar(encabezado) != {"alg": "HS256", "typ": "JWT"}:
            return False
        datos = _decodificar(cuerpo)
        iat, exp = datos["iat"], datos["exp"]
        ahora = int(time()) if ahora is None else ahora
        return (type(iat) is int and type(exp) is int and 0 < exp - iat <= 30 and iat <= ahora + 2 and ahora < exp
                and datos["iss"] == "yulisaspa-express" and datos["aud"] == "yulisaspa-lia" and datos["scope"] == scope)
    except (KeyError, TypeError, ValueError):
        return False
