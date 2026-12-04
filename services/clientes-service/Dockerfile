FROM node:24-bookworm-slim
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/src/config/database.js ./src/config/
COPY backend/src/utils/auth.js ./src/utils/
COPY backend/src/middlewares/auth.middleware.js ./src/middlewares/
COPY backend/src/repositories/clientes.repository.js backend/src/repositories/cliente-accesos.repository.js backend/src/repositories/usuarios.repository.js ./src/repositories/
COPY backend/src/controllers/clientes.controller.js ./src/controllers/
COPY backend/src/routes/clientes.routes.js backend/src/routes/portal-cliente.routes.js ./src/routes/
COPY services/shared/servicio-http.js services/clientes-service/src/app.js ./src/servicio/
USER node
EXPOSE 3004
CMD ["node", "src/servicio/app.js"]
