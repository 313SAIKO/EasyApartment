# syntax=docker/dockerfile:1

# ---- dependencies (including the Prisma CLI used for generate/migrate) ----
FROM node:24-bookworm-slim AS deps
# The Prisma CLI looks up the OpenSSL version for its migration engine.
RUN apt-get update && apt-get install -y --no-install-recommends openssl     && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- compile ----
FROM deps AS build
COPY . .
# prisma.config.ts reads DATABASE_URL; generate does not connect to it.
ENV DATABASE_URL=postgresql://build@localhost:5432/easyapartment_dev
RUN npm run db:generate && npm run build

# ---- one-shot job: apply migrations, then add demo data ----
FROM build AS migrate
USER node
# Run the binaries directly: npm needs a writable cache, and the job runs read-only.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node prisma/seed.cjs"]

# ---- API runtime: production dependencies only, non-root ----
FROM node:24-bookworm-slim AS runtime
ENV NODE_OPTIONS=--enable-source-maps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/dist ./dist
# Writable location for SECURITY_LOG_FILE when a volume is mounted here.
RUN mkdir -p /var/log/easyapartment && chown node:node /var/log/easyapartment
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "dist/main"]
