#!/bin/sh
set -eu

app_url=${APP_URL:?APP_URL must be set to the public application URL}
if [ "$(printf '%s' "$app_url" | tr -d '\r\n')" != "$app_url" ]; then
    echo 'APP_URL must not contain line breaks.' >&2
    exit 1
fi
if ! printf '%s' "$app_url" | grep -Eq '^https?://[A-Za-z0-9.-]+(:[0-9]+)?(/[^"\\[:space:]<>]*)?$'; then
    echo 'APP_URL must be an absolute http(s) URL.' >&2
    exit 1
fi
printf 'window.THEOPHILUS_APP_URL = "%s";\n' "$app_url" > /tmp/theophilus-landing-config.js
