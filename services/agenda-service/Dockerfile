FROM node:24-bookworm-slim
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/src/config/database.js ./src/config/
COPY backend/src/utils/auth.js ./src/utils/
COPY backend/src/middlewares/auth.middleware.js ./src/middlewares/
COPY backend/src/repositories/citas.repository.js backend/src/repositories/auditoria-citas.repository.js backend/src/repositories/usuarios.repository.js ./src/repositories/
COPY backend/src/controllers/citas.controller.js ./src/controllers/
COPY backend/src/routes/citas.routes.js backend/src/routes/portal-agenda.routes.js ./src/routes/
COPY services/shared/servicio-http.js services/agenda-service/src/app.js ./src/servicio/
USER node
EXPOSE 3003
CMD ["node", "src/servicio/app.js"]
