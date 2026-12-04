FROM node:24-bookworm-slim
WORKDIR /app
COPY services/catalog-service/package*.json ./
RUN npm ci --omit=dev
COPY services/catalog-service/src ./src
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads
USER node
EXPOSE 3002
CMD ["node", "src/app.js"]
