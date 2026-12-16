# syntax=docker/dockerfile:1
FROM node:24-bookworm AS build
WORKDIR /app
RUN npm install --global pnpm@11.9.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build:landing

FROM nginx:1.30-alpine
COPY docker/landing/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/landing/configure.sh /docker-entrypoint.d/40-configure-app-url.sh
COPY --from=build /app/dist/landing /usr/share/nginx/html
COPY public/favicon.svg /usr/share/nginx/html/favicon.svg
COPY public/favicon-hell.svg /usr/share/nginx/html/favicon-hell.svg
RUN chmod +x /docker-entrypoint.d/40-configure-app-url.sh
EXPOSE 8080
