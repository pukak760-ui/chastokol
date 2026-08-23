/* Крошечный сервер без зависимостей: раздаёт собранную игру из dist/ */
const http = require("http");
const fs = require("fs");
const path = require("path");

const DIST = path.join(__dirname, "dist");
const PORT = Number(process.env.PORT) || 8321;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || "/").split("?")[0]);
  if (p === "/") p = "/index.html";
  let file = path.normalize(path.join(DIST, p));
  if (!file.startsWith(DIST)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST, "index.html");
  }
  if (!fs.existsSync(file)) {
    res.writeHead(404);
    res.end("Сначала соберите игру: npm run build (или запустите setup)");
    return;
  }
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": "no-cache",
  });
  fs.createReadStream(file).pipe(res);
});

server.on("error", (e) => {
  console.error("Не удалось запустить сервер:", e.message);
  console.error("Возможно, порт " + PORT + " занят. Закройте старую копию игры (stop.bat) и повторите.");
  process.exit(1);
});

server.listen(PORT, () => {
  console.log("============================================");
  console.log("  ЧАСТОКОЛ запущен");
  console.log("  Откройте в браузере: http://localhost:" + PORT);
  console.log("  Остановить сервер:   stop.bat (или Ctrl+C)");
  console.log("============================================");
});
