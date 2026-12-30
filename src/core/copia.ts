import { diasEntre } from "./datas";

export interface Item {
  c: string;
  x: { id: string } & Record<string, unknown>;
}
export const DIAS_ENTRE_COPIAS = 7;
export const TAMANHO_PARTE = 170_000;

export const precisaCopiar = (ultima: string | undefined, hoje: string) =>
  !ultima || diasEntre(ultima, hoje) >= DIAS_ENTRE_COPIAS;
/** Duas cópias alternadas: se uma falhar no meio, a outra continua inteira. */
export const proximaVaga = (atual?: string) => (atual === "a" ? "b" : "a");

const bytes = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length + 40;

/** O banco limita o tamanho de cada documento, então a cópia vai em partes. */
export function fatiar(dados: Record<string, Item["x"][]>, max = TAMANHO_PARTE): { itens: Item[] }[] {
  const partes: { itens: Item[] }[] = [];
  let atual: Item[] = [],
    tamanho = 0;
  for (const [c, lista] of Object.entries(dados))
    for (const x of lista) {
      if (c === "config" && x.id === "backup") continue;
      const t = bytes(x);
      if (atual.length && tamanho + t > max) {
        partes.push({ itens: atual });
        atual = [];
        tamanho = 0;
      }
      atual.push({ c, x });
      tamanho += t;
    }
  if (atual.length) partes.push({ itens: atual });
  return partes;
}

export function juntar(partes: ({ itens?: Item[] } | undefined)[]) {
  const out: Record<string, Item["x"][]> = {};
  for (const p of partes) {
    if (!Array.isArray(p?.itens)) throw new Error("Essa cópia está incompleta.");
    for (const { c, x } of p.itens) (out[c] ??= []).push(x);
  }
  return out;
}
