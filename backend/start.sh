#!/bin/sh
set -e

cd /app/backend
echo "Starting server..."
exec node src/server.js
