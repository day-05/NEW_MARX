# gateway

Punto de entrada único de la API. No contiene reglas de negocio.

- Enruta por prefijo: `/api/usuarios` y `/api/trabajadores` a `auth-service`; `/api/servicios`, `/api/productos` y el catálogo público de `/api/tienda` a `catalog-service`; el resto a `backend` mientras se extraen los demás dominios.
- Resuelve la sesión una vez con `POST /internal/sesion` de `auth-service` y propaga `X-Usuario-Id`, `X-Usuario-Rol` y `X-Trabajador-Id`.
- Añade `X-Correlation-Id` y `X-Interno-Token` a cada reenvío, con timeout de 15 s y errores uniformes `502/504`.
- Salud: `GET /health`.

## Ejecución local

```powershell
npm install
$env:AUTH_URL='http://127.0.0.1:3001'; $env:CATALOG_URL='http://127.0.0.1:3002'; $env:LEGACY_URL='http://127.0.0.1:3000'
node src/app.js
```
