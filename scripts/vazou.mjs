// Impede que dado pessoal entre no repositório. Os termos exatos ficam em privado/termos.txt; aqui só entram padrões genéricos.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const padroes = [
  /trig_[A-Za-z0-9]{10,}/,
  /sk-ant-[\w-]+/,
  /gh[pousr]_[A-Za-z0-9]{20,}/,
  /[\w.+-]+@(gmail|outlook|hotmail|yahoo)\.\w+/i,
  /claude\.ai\/(artifact|chat)\/\w+/,
  /\b[0-9a-f]{24}\b/,
];
if (existsSync("privado/termos.txt"))
  for (const t of readFileSync("privado/termos.txt", "utf8").split("\n").filter(Boolean)) padroes.push(new RegExp(t, "i"));

const arquivos = execSync("git ls-files -co --exclude-standard", { encoding: "utf8" })
  .split("\n")
  .filter((f) => f && existsSync(f) && !/\.(webp|png)$|package-lock\.json$/.test(f));
for (const f of ["dist/index.html", "dist/en/index.html"]) if (existsSync(f)) arquivos.push(f);
let achou = 0;
for (const f of arquivos)
  readFileSync(f, "utf8")
    .split("\n")
    .forEach((l, n) => {
      for (const p of padroes) {
        const m = l.match(p);
        if (m) {
          achou++;
          console.error(`${f}:${n + 1} bate com ${p}`);
        }
      }
    });
console.log(achou ? `${achou} trecho(s) para revisar` : `${arquivos.length} arquivos conferidos, nada pessoal`);
process.exitCode = achou ? 1 : 0;
