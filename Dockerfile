FROM node:24-bookworm-slim AS base
WORKDIR /app
COPY package*.json ./

FROM base AS development
RUN npm ci --no-audit --no-fund

FROM development AS build
COPY vite.config.ts tsconfig.json ./
COPY src ./src
RUN npm run build

FROM base AS dependencies
RUN npm ci --omit=dev --no-audit --no-fund

FROM base AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 BODY_SIZE_LIMIT=6M STORAGE_PATH=/data/uploads
RUN mkdir -p /data/uploads && chown node:node /data/uploads
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY drizzle ./drizzle
COPY scripts/migrate.mjs scripts/maintenance.mjs ./scripts/
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD ["node","-e","fetch('http://127.0.0.1:3000/health/ready').then(r=>process.exit(r.ok?0:1))"]
CMD ["node","build"]
