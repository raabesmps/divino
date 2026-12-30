import { createServer } from "node:http";
import { readFileSync } from "node:fs";

createServer((q, r) =>
  r
    .writeHead(200, { "content-type": "text/html; charset=utf-8" })
    .end(readFileSync(q.url.startsWith("/en") ? "dist/en/index.html" : "dist/index.html")),
).listen(4173, "127.0.0.1", () => console.log("Demo em http://127.0.0.1:4173"));
