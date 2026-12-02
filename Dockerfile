# ==============================================================================
# Stage 1: Build the React + Vite frontend
# ==============================================================================
FROM node:22-slim AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ==============================================================================
# Stage 2: Production Node.js + Express backend serving the built SPA
# ==============================================================================
FROM node:22-slim AS production

WORKDIR /app/backend

ENV NODE_ENV=production
ENV PORT=8080

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

COPY backend/ ./
COPY --from=frontend-builder /app/frontend/dist ./public

EXPOSE 8080

CMD ["npm", "start"]
