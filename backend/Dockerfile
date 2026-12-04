FROM node:24-bookworm-slim
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/src ./src
COPY frontend/public /app/frontend/public
RUN mkdir -p /app/backend/.demo-data && chown -R node:node /app/backend
USER node
EXPOSE 3000
CMD ["node", "src/app.js"]
