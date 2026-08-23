#!/bin/sh
# ЧАСТОКОЛ — запуск игры (macOS / Linux)
cd "$(dirname "$0")" || exit 1

if [ ! -f dist/index.html ]; then
  echo "Игра ещё не собрана. Сначала запустите: sh setup.sh"
  exit 1
fi

node server.js &
SERVER_PID=$!
sleep 1

if command -v open >/dev/null 2>&1; then
  open http://localhost:8321
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open http://localhost:8321
else
  echo "Откройте в браузере: http://localhost:8321"
fi

wait "$SERVER_PID"
