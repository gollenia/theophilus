
# syntax=docker/dockerfile:1

# --------------------------------------------------
# 1. React / Vite
# --------------------------------------------------
FROM node:24-alpine AS frontend

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build


# --------------------------------------------------
# 2. Laravel / Composer
# --------------------------------------------------
FROM serversideup/php:8.5-fpm-nginx AS app

USER root
WORKDIR /var/www/html

# Anwendungscode
COPY --chown=www-data:www-data . .

# Composer-Abhängigkeiten
RUN composer install \
    --no-dev \
    --no-interaction \
    --prefer-dist \
    --optimize-autoloader \
    && rm -rf /root/.cache/composer

# Fertig gebautes Frontend
COPY --from=frontend --chown=www-data:www-data \
    /app/public/build /var/www/html/public/build

# Laravel-Verzeichnisse
RUN mkdir -p \
    storage/app/public \
    storage/framework/cache/data \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache \
    && ln -sfn ../storage/app/public public/storage \
    && chown -R www-data:www-data storage bootstrap/cache \
    && chmod -R ug+rwX storage bootstrap/cache

USER www-data

ENV APP_ENV=production \
    APP_DEBUG=false \
    PHP_OPCACHE_ENABLE=1 \
    PHP_MEMORY_LIMIT=512M \
    SSL_MODE=off

EXPOSE 8080
