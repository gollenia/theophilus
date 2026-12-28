# syntax=docker/dockerfile:1

FROM serversideup/php:8.5-fpm-nginx AS application

USER root
WORKDIR /var/www/html
COPY --chown=www-data:www-data . .
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
RUN ffmpeg -version >/dev/null && ffprobe -version >/dev/null && ffmpeg -encoders 2>/dev/null | grep -q libmp3lame
RUN install-php-extensions gd
RUN php -r 'exit(extension_loaded("pdo_pgsql") ? 0 : 1);'
RUN mkdir -p storage/app/public storage/app/private storage/framework/cache/data \
        storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader \
    && ln -sfn ../storage/app/public public/storage \
    && chown -R www-data:www-data storage bootstrap/cache \
    && chmod -R ug+rwX storage bootstrap/cache

FROM node:24-bookworm AS node

FROM application AS frontend
USER root
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
RUN node /usr/local/lib/node_modules/npm/bin/npm-cli.js install --global pnpm@11.9.0
RUN pnpm install --frozen-lockfile
ARG THEOPHILUS_VERSION=
RUN pnpm run build

FROM application AS production
ARG THEOPHILUS_VERSION=
ENV THEOPHILUS_VERSION=${THEOPHILUS_VERSION}
COPY --from=frontend --chown=www-data:www-data /var/www/html/public/build /var/www/html/public/build
USER www-data
ENV APP_ENV=production APP_DEBUG=false PHP_OPCACHE_ENABLE=1 PHP_MEMORY_LIMIT=512M SSL_MODE=off
EXPOSE 8080
