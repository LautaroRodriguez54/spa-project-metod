FROM node:24-bookworm-slim
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --include=dev
COPY backend/ ./
COPY frontend/src/opiniones-ejemplo.json /app/frontend/src/opiniones-ejemplo.json
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "start"]
