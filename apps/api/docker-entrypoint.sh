#!/bin/sh
set -e

# Run database migrations on startup/release if RUN_MIGRATIONS is set to "true" (default)
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "🚀 [TablePay API] Checking and executing database migrations..."
  npx prisma migrate deploy
  echo "✅ [TablePay API] Migrations applied successfully."
fi

# Execute the primary container command
exec "$@"
