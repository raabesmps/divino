/**
 * Roda o importador fora do painel (é o que o agente importador chama). Lê o clone do repositório de
 * pautas e os documentos do painel, e escreve o plano. Não fala com a rede nem grava no painel.
 *
 *   node importador.mjs <pasta do clone> <painel.json> <plano.json> <commit>
 */
import { lstatSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { planejarImportacao, type Arquivo } from "../core/importacao";

const [raiz, painel, saida, commit] = process.argv.slice(2);
if (!raiz || !painel || !saida || !commit) {
  console.error("uso: node importador.mjs <clone> <painel.json> <plano.json> <commit>");
  process.exit(2);
}

const arquivos: Arquivo[] = [];
for (const pasta of ["pautas", "banco", "planejamento", "artigos", "materiais"]) {
  let nomes: string[] = [];
  try {
    if (lstatSync(join(raiz, pasta)).isDirectory()) nomes = readdirSync(join(raiz, pasta));
  } catch {
    continue;
  }
  for (const nome of nomes.sort()) {
    const info = lstatSync(join(raiz, pasta, nome));
    // link simbólico e subpasta ficam de fora; só texto é lido
    if (!info.isFile()) continue;
    const texto = /\.(json|md)$/.test(nome) && info.size <= 500_000 ? readFileSync(join(raiz, pasta, nome), "utf8") : "";
    arquivos.push({ caminho: `${pasta}/${nome}`, texto });
  }
}

const agora = new Date();
const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
const vazio = { topicos: [], ideias: [], rascunhos: [], importados: [], externos: [] };
const plano = planejarImportacao({
  arquivos,
  commit,
  existentes: { ...vazio, ...JSON.parse(readFileSync(painel, "utf8")) },
  hoje,
  agora: agora.toISOString(),
});
writeFileSync(saida, JSON.stringify(plano, null, 1));
console.log(JSON.stringify(plano.resumo));
