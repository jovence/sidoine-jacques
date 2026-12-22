# syntax=docker/dockerfile:1

# 1. Build the site. Nothing from this stage ships except dist/.
FROM node:22-alpine AS build
WORKDIR /app

# Packages first: this layer is reused until package-lock.json changes.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

COPY . .
# Address of the server that stores the answers. Fixed at build time and public.
ARG VITE_API_URL=""
RUN VITE_API_URL="$VITE_API_URL" npm run build

# 2. Serve it: nginx only, no Node, no source, no root.
FROM nginx/nginx-unprivileged:1.30-alpine-slim
LABEL org.opencontainers.image.title="sidoine-jacques" \
      org.opencontainers.image.source="https://github.com/jovence/sidoine-jacques"

# Security fixes published since the base image was built.
USER root
RUN apk upgrade --no-cache

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

# A number, so Kubernetes can enforce runAsNonRoot.
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=3s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

ENTRYPOINT ["nginx", "-g", "daemon off;"]
