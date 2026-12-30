// Serve a fixed snapshot with the same gzip settings on both sides of a comparison.
// Run from arjan-portfolio with the path to an extracted public/ directory and port.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { gzipSync } from "node:zlib";
const [root = "public", port = "8821"] = process.argv.slice(2);
const files = new Map();
for (const file of fs.readdirSync(path.join(root, "pit-stop-lab"), {
  recursive: true,
})) {
  const type = {
    ".js": "application/javascript",
    ".html": "text/html",
    ".glb": "model/gltf-binary",
    ".webp": "image/webp",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".css": "text/css",
  }[path.extname(file)];
  if (!type) continue;
  files.set("/pit-stop-lab/" + file.split(path.sep).join("/"), [
    type,
    gzipSync(fs.readFileSync(path.join(root, "pit-stop-lab", file))),
  ]);
}
http
  .createServer((req, res) => {
    const item = files.get(req.url.split("?")[0]);
    if (!item) return res.writeHead(404).end();
    res.writeHead(200, {
      "content-type": item[0],
      "content-encoding": "gzip",
      "content-length": item[1].length,
    });
    res.end(item[1]);
  })
  .listen(Number(port), "127.0.0.1");
