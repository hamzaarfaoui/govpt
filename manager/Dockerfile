# --- Stage 1: Base dependencies ---
FROM node:22-alpine AS deps
WORKDIR /app

COPY package*.json ./
RUN npm ci

# --- Stage 2: Dev (Hot-Reload / HMR) ---
FROM deps AS dev
WORKDIR /app

ARG VITE_APP_NAME="GoVPT Manager"
ARG VITE_APP_URL="https://manager.govpt.localhost"
ARG VITE_API_BASE_URL="https://api.govpt.localhost"

ENV VITE_APP_NAME=$VITE_APP_NAME
ENV VITE_APP_URL=$VITE_APP_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

# --- Stage 3: Build static bundle ---
FROM deps AS builder
WORKDIR /app

COPY . .
ARG VITE_APP_NAME="GoVPT Manager"
ARG VITE_APP_URL="https://manager.govpt.localhost"
ARG VITE_API_BASE_URL="https://api.govpt.localhost/api/v1"

ENV VITE_APP_NAME=$VITE_APP_NAME
ENV VITE_APP_URL=$VITE_APP_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN npm run build

# --- Stage 4: Production / Runtime Nginx ---
FROM nginx:1.27-alpine AS prod
RUN apk add --no-cache curl

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost/health || exit 1

CMD ["nginx", "-g", "daemon off;"]