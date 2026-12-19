# Build from the repo root: docker build -f apps/web/Dockerfile .
FROM node:__NODE_VERSION__-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared packages/shared
RUN npm ci --workspace apps/web --workspace packages/shared --include-workspace-root
COPY apps/web apps/web
RUN npm run build -w apps/web

FROM nginx:1.27-alpine AS runtime
ARG API_UPSTREAM=http://api:__API_PORT__
ENV API_UPSTREAM=${API_UPSTREAM}
COPY apps/web/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
