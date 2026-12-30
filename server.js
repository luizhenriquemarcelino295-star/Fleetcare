const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const root = path.join(__dirname, "www");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function start(port) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    let file = path.normalize(path.join(root, urlPath));
    if (!file.startsWith(root)) {
      res.writeHead(403);
      return res.end("Acesso negado");
    }
    if (urlPath.endsWith("/")) file = path.join(file, "index.html");
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        return res.end("Não encontrado");
      }
      res.writeHead(200, { "Content-Type": types[path.extname(file).toLowerCase()] || "application/octet-stream" });
      res.end(data);
    });
  });
  server.on("error", err => {
    if (err.code === "EADDRINUSE" && port < port + 10) start(port + 1);
    else throw err;
  });
  server.listen(port, () => {
    console.log(`FleetCare rodando:`);
    console.log(`  Local:   http://localhost:${port}`);
    Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === "IPv4" && !i.internal).forEach(i => console.log(`  Rede:    http://${i.address}:${port}  (abre no celular na mesma Wi-Fi)`));
  });
}

start(8080);
