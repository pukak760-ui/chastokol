#!/bin/sh
# ЧАСТОКОЛ — установка для macOS и Linux
cd "$(dirname "$0")" || exit 1

echo "======================================================"
echo "  ЧАСТОКОЛ — полная подготовка игры"
echo "======================================================"

if ! command -v node >/dev/null 2>&1; then
  echo "[!] Node.js не найден. Установите его: https://nodejs.org"
  exit 1
fi

echo "[1/2] Ставим зависимости..."
npm install --no-audit --no-fund || exit 1

echo "[2/2] Собираем игру..."
npm run build || exit 1

chmod +x play.sh 2>/dev/null

DESKTOP="$HOME/Desktop"
[ -d "$DESKTOP" ] || DESKTOP="$HOME"

if [ "$(uname)" = "Darwin" ]; then
  printf '#!/bin/sh\ncd "%s" && ./play.sh\n' "$(pwd)" > "$DESKTOP/Частокол.command"
  chmod +x "$DESKTOP/Частокол.command"
  echo ""
  echo "ГОТОВО! На рабочем столе появился «Частокол.command» — двойной клик запускает игру."
else
  printf '[Desktop Entry]\nType=Application\nName=Частокол\nExec=sh "%s/play.sh"\nPath=%s\nTerminal=false\n' "$(pwd)" "$(pwd)" > "$DESKTOP/chastokol.desktop"
  chmod +x "$DESKTOP/chastokol.desktop" 2>/dev/null
  echo ""
  echo "ГОТОВО! Ярлык chastokol.desktop создан на рабочем столе."
fi
