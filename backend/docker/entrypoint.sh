#!/usr/bin/env bash
set -euo pipefail

cd /var/www/html

if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
fi

# Generate APP_KEY if missing or placeholder
if [ -z "${APP_KEY:-}" ]; then
  if ! grep -q '^APP_KEY=base64:' .env 2>/dev/null; then
    php artisan key:generate --force --no-interaction
  fi
fi

echo "Waiting for PostgreSQL at ${DB_HOST:-postgres}:${DB_PORT:-5432}..."
until pg_isready -h "${DB_HOST:-postgres}" -p "${DB_PORT:-5432}" -U "${DB_USERNAME:-smartgate}" >/dev/null 2>&1; do
  sleep 1
done

echo "Waiting for Redis at ${REDIS_HOST:-redis}:${REDIS_PORT:-6379}..."
until php -r "exit(@fsockopen(getenv('REDIS_HOST') ?: 'redis', (int)(getenv('REDIS_PORT') ?: 6379), \$errno, \$errstr, 2) ? 0 : 1);" >/dev/null 2>&1; do
  sleep 1
done

MODE="${1:-api}"

if [ "$MODE" = "worker" ]; then
  echo "Waiting for tickets table migration before starting queue worker..."
  until php -r "
    try {
      \$pdo = new PDO(
        sprintf('pgsql:host=%s;port=%s;dbname=%s', getenv('DB_HOST') ?: 'postgres', getenv('DB_PORT') ?: '5432', getenv('DB_DATABASE') ?: 'smart_gate_in'),
        getenv('DB_USERNAME') ?: 'smartgate',
        getenv('DB_PASSWORD') ?: 'smartgate_secret'
      );
      \$stmt = \$pdo->query(\"SELECT to_regclass('public.tickets')\");
      exit(\$stmt && \$stmt->fetchColumn() ? 0 : 1);
    } catch (Throwable \$e) {
      exit(1);
    }
  " >/dev/null 2>&1; do
    sleep 2
  done

  echo "Starting Laravel Redis Queue Worker..."
  exec php artisan queue:work redis --sleep=1 --tries=3 --backoff=2 --timeout=30 --verbose
fi

echo "Running database migrations and idempotent seeding..."
php artisan migrate --force --no-interaction
php artisan db:seed --force --no-interaction
php artisan config:cache
php artisan route:cache
php artisan view:cache

APP_PORT="${PORT:-8000}"
sed -i "s/listen [0-9]\+ default_server;/listen ${APP_PORT} default_server;/" /etc/nginx/http.d/default.conf

echo "Starting PHP-FPM and Nginx on :${APP_PORT}..."
php-fpm -D
exec nginx -g "daemon off;"
