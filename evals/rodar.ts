// ANTHROPIC_API_KEY=... npm run avaliar            → todos os casos, uma vez
// MODELO=... VEZES=3 npm run avaliar limites       → só um tema ou caso, três vezes
// Custa dinheiro: cada caso faz de 1 a 6 chamadas à API.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  emDolar,
  ehData,
  FERRAMENTAS,
  marcarChoques,
  periodo,
  PRECOS,
  promptMuricy,
  validarItens,
  type Compromisso,
  type ItemProposto,
} from "../src/core";
import { avaliar, type Caso } from "./avaliar";

const chave = process.env.ANTHROPIC_API_KEY;
if (!chave) throw new Error("Defina ANTHROPIC_API_KEY. Ela só é usada para chamar a API e não é gravada.");
const modelo = process.env.MODELO ?? "claude-sonnet-5-6",
  vezes = Number(process.env.VEZES ?? 1),
  filtro = process.argv[2];
const base = JSON.parse(readFileSync("evals/muricy.json", "utf8"));
const agenda: Compromisso[] = base.agenda;
const uso = { modelo, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

async function chamar(messages: unknown[]) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": chave!, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: modelo,
      max_tokens: 2000,
      messages,
      tools: FERRAMENTAS.map(({ inputSchema, ...f }) => ({ ...f, input_schema: inputSchema })),
    }),
  });
  if (!r.ok) throw new Error(`API ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const j: any = await r.json();
  uso.input += j.usage?.input_tokens ?? 0;
  uso.output += j.usage?.output_tokens ?? 0;
  return j;
}

/** As mesmas travas do painel, sobre uma agenda de mentira. */
function ferramentas() {
  const conhecidos = new Map<string, Compromisso>();
  const estado: { itens: ItemProposto[] } = { itens: [] };
  const usar = (nome: string, a: any) => {
    if (nome === "ver_agenda") {
      if (!ehData(a.de) || !ehData(a.ate) || a.ate < a.de) throw new Error("Datas inválidas. Use AAAA-MM-DD.");
      const l = agenda.filter((e) => e.date >= a.de && e.date <= a.ate);
      l.forEach((e) => conhecidos.set(e.id, e));
      return {
        compromissos: l.map((e) => ({
          id: e.id,
          dia: e.date,
          inicio: e.start,
          fim: e.end,
          titulo: e.title,
          agenda: e.outra ? `${base.soLeitura} (só leitura)` : "oficial",
        })),
      };
    }
    const itens = validarItens(a.itens, { conhecidos, hoje: base.hoje, cores: {}, soLeitura: base.soLeitura });
    periodo(itens);
    const conflitos = marcarChoques(itens, agenda);
    estado.itens = itens;
    return { ok: true, mostrado: itens.length, conflitos };
  };
  return { usar, estado };
}

async function rodar(c: Caso) {
  const { usar, estado } = ferramentas();
  const messages: any[] = [{ role: "user", content: promptMuricy({ ...base, mensagem: c.mensagem }) }];
  let texto = "";
  for (let volta = 0; volta < 6; volta++) {
    const r = await chamar(messages);
    texto =
      r.content
        .filter((b: any) => b.type === "text")
        .map((b: any) => b.text)
        .join("\n") || texto;
    const pedidos = r.content.filter((b: any) => b.type === "tool_use");
    if (!pedidos.length) break;
    messages.push(
      { role: "assistant", content: r.content },
      {
        role: "user",
        content: pedidos.map((b: any) => {
          try {
            return { type: "tool_result", tool_use_id: b.id, content: JSON.stringify(usar(b.name, b.input)) };
          } catch (e) {
            return { type: "tool_result", tool_use_id: b.id, is_error: true, content: (e as Error).message };
          }
        }),
      },
    );
  }
  return { texto, itens: estado.itens };
}

const casos: Caso[] = base.casos.filter((c: Caso) => !filtro || c.tema === filtro || c.id === filtro);
if (!casos.length) throw new Error(`Nenhum caso ou tema chamado "${filtro}".`);
const linhas = [];
for (const c of casos)
  for (let n = 1; n <= vezes; n++) {
    const r = await rodar(c),
      falhas = avaliar(c, r.itens, r.texto, agenda);
    linhas.push({ caso: c.id, tema: c.tema, vez: n, passou: !falhas.length, falhas, ...r });
    console.log(`${falhas.length ? "✗" : "✓"} ${c.id}${falhas.length ? `: ${falhas.join("; ")}` : ""}`);
  }
const ok = linhas.filter((l) => l.passou).length;
const custo = PRECOS[modelo] ? `US$ ${emDolar(uso)!.toFixed(3)}` : "custo sem preço conhecido";
console.log(`\n${ok} de ${linhas.length} (${modelo}), ${custo}`);
mkdirSync("evals/resultados", { recursive: true });
writeFileSync(
  `evals/resultados/${new Date().toISOString().slice(0, 16).replace(":", "h")}.json`,
  JSON.stringify({ modelo, vezes, ok, total: linhas.length, uso, linhas }, null, 1),
);
process.exitCode = ok === linhas.length ? 0 : 1;
