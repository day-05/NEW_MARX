FROM node:24-bookworm-slim
WORKDIR /app
COPY services/auth-service/package*.json ./
RUN npm ci --omit=dev
COPY services/auth-service/src ./src
USER node
EXPOSE 3001
CMD ["node", "src/app.js"]
