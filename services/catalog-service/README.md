# catalog-service

Catálogo e inventario de YulisaSpa. Es dueño de `servicios`, `productos` y `producto_categorias`.

- Puerto interno: `3002`.
- Público a través del gateway: `/api/servicios`, `/api/productos` y la parte pública de `/api/tienda` (`productos`, `recomendaciones`, `cotizacion`).
- El consumo de stock ligado a una cita sigue en el backend legacy hasta extraer reservas.
- Salud: `GET /health` comprueba la conexión SQL.

El gateway valida la sesión y envía `X-Usuario-Id`, `X-Usuario-Rol` y `X-Trabajador-Id`. Las peticiones internas se autentican con `X-Interno-Token`.

## Ejecución local

```powershell
npm install
node --env-file=../backend/.env.demo src/app.js
```
