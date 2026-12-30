import { createServer } from "node:http";
import { readFileSync } from "node:fs";

createServer((_, r) =>
  r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(readFileSync("dist/index.html")),
).listen(4173, "127.0.0.1", () => console.log("Demo em http://127.0.0.1:4173"));
