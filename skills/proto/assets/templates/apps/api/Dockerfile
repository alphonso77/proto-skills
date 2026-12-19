# Build from the repo root: docker build -f apps/api/Dockerfile .
FROM node:__NODE_VERSION__-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN npm ci --workspace apps/api --workspace packages/shared --include-workspace-root

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w apps/api

FROM node:__NODE_VERSION__-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=deps /app/node_modules node_modules
COPY --from=deps /app/package.json ./
COPY --from=build /app/apps/api/package.json apps/api/
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/api/drizzle apps/api/drizzle
COPY --from=build /app/packages/shared packages/shared
USER app
EXPOSE __API_PORT__
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:__API_PORT__/health || exit 1
CMD ["node", "apps/api/dist/server.js"]
