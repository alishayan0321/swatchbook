/* Tiny dependency-free static server. Tooling only — the site itself is plain files.
   Usage: node tests/serve.mjs 8126 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".md": "text/markdown; charset=utf-8"
};

export function startServer(port = 8126, root = ROOT) {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent((req.url || "/").split("?")[0]);
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.join(root, path.normalize(rel).replace(/^([/\\])+/, ""));
    if (!file.startsWith(root)) return res.writeHead(403).end("forbidden");
    fs.readFile(file, (err, buf) => {
      if (err) return res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("not found");
      res.writeHead(200, {
        "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
        "cache-control": "no-store"
      }).end(buf);
    });
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      const actual = server.address().port;
      resolve({ server, url: `http://127.0.0.1:${actual}`, port: actual });
    });
  });
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  startServer(Number(process.argv[2] || 8126)).then(({ url }) => {
    console.log(`SWATCHBOOK serving ${ROOT}`);
    console.log(`  ${url}`);
    console.log("Ctrl+C to stop.");
  });
}
