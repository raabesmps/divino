// node scripts/construir.mjs demo     → dist/index.html, com a pessoa inventada de config/demo.json
// node scripts/construir.mjs privado  → dist/privado.html, com privado/config.json (nunca vai para o Git)
import { build } from "esbuild";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const alvo = process.argv[2] ?? "demo";
if (!["demo", "privado"].includes(alvo)) throw new Error("Use: demo ou privado");
const demo = alvo === "demo";
const ler = (p) => readFileSync(p, "utf8");
const CONFIG = JSON.parse(ler(demo ? "config/demo.json" : "privado/config.json"));

const ARTE = {};
for (const pasta of demo ? ["src/arte"] : ["src/arte", "privado"])
  for (const f of existsSync(pasta) ? readdirSync(pasta) : [])
    if (f.endsWith(".webp")) ARTE[f.replace(".webp", "")] = `data:image/webp;base64,${readFileSync(`${pasta}/${f}`, "base64")}`;

const trocar = {
  name: "trocar-chaves",
  setup(b) {
    b.onLoad({ filter: /src\/app\/app\.js$/ }, ({ path }) => ({
      loader: "js",
      contents: ler(path).replace(/\{\{(\w+)\}\}/g, (tudo, k) => {
        if (tudo === "{{chave}}") return tudo;
        if (typeof CONFIG[k] !== "string") throw new Error(`Falta "${k}" na configuração`);
        return CONFIG[k];
      }),
    }));
  },
};

const { outputFiles } = await build({
  stdin: { contents: `${demo ? 'import "./src/demo/entrada";' : ""}import "./src/app/app.js";`, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
  charset: "utf8",
  minify: demo,
  legalComments: "none",
  define: { CONFIG: JSON.stringify(CONFIG), ARTE: JSON.stringify(ARTE) },
  plugins: [trocar],
});
const codigo = outputFiles[0].text.replaceAll("</script", "<\\/script");
const estilo = ler("src/app/estilo.css") + (demo ? ler("src/demo/demo.css") : "");
const cabecalho = demo
  ? '<meta name="description" content="Demonstração do Divino, um painel pessoal com agentes. Dados inventados.">'
  : (CONFIG.cabecalho ?? "");

const html = ler("src/app/modelo.html")
  .replace("<!--CABECALHO-->", () => cabecalho)
  .replace("/*ESTILO*/", () => estilo)
  .replace("/*CODIGO*/", () => codigo);
mkdirSync("dist", { recursive: true });
const saida = demo ? "dist/index.html" : "dist/privado.html";
writeFileSync(saida, html);
console.log(`${saida}: ${Math.round(html.length / 1024)} KB`);
