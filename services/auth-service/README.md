# auth-service

Identidad de YulisaSpa. Es dueño de `usuarios`, `roles` y `trabajadores`.

- Puerto interno: `3001`.
- Público a través del gateway: `/api/usuarios`, `/api/trabajadores`.
- Contrato interno: `POST /internal/sesion` (cabecera `X-Interno-Token`) resuelve la sesión que el gateway reutiliza.
- Salud: `GET /health` comprueba la conexión SQL.

## Ejecución local

```powershell
npm install
node --env-file=../backend/.env.demo src/app.js
```

`JWT_SECRET` debe coincidir con el del resto de servicios para validar los tokens existentes.
