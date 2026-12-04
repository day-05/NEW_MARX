FROM node:24-bookworm-slim
WORKDIR /app
COPY gateway/package*.json ./
RUN npm ci --omit=dev
COPY gateway/src ./src
USER node
EXPOSE 3000
CMD ["node", "src/app.js"]
