# syntax=docker/dockerfile:1

# 1. Packages the running API needs, and nothing else.
FROM node:22-alpine AS packages
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# 2. TypeScript to JavaScript.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# 3. What runs: Node, the compiled API and its migrations. No npm, no source, no root.
FROM node:22-alpine
LABEL org.opencontainers.image.title="sidoine-jacques-api" \
      org.opencontainers.image.source="https://github.com/jovence/sidoine-jacques"
RUN apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn*
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY package.json ./
COPY --from=packages /app/node_modules ./node_modules
COPY migrations ./migrations
COPY --from=build /app/dist ./dist

# A number, so Kubernetes can enforce runAsNonRoot. 1000 is the "node" user.
USER 1000
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/api/health/live || exit 1

CMD ["node", "dist/main.js"]
