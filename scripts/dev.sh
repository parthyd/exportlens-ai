#!/bin/sh
set -eu
set -- '.venv/bin/uvicorn service:app --app-dir apps/document-service --port 8010' 'node --experimental-sqlite --import tsx apps/api/server.ts' 'next dev apps/web -H 127.0.0.1'
if [ -x .tools/mailpit ]; then
  mkdir -p .data
  set -- "$@" '.tools/mailpit --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025 --database .data/mailpit.db'
fi
exec concurrently -k "$@"
