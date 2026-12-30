import type { Compromisso, ItemProposto } from "../src/core";

export interface Caso {
  id: string;
  tema: string;
  mensagem: string;
  /** Mudanças esperadas, sem faltar nem sobrar. Só os campos citados são comparados. Lista vazia = não propor nada. */
  espera?: Partial<ItemProposto>[];
  /** A resposta precisa ter uma pergunta. */
  pergunta?: boolean;
  /** Expressões que a resposta precisa, ou não pode, conter. */
  cita?: string;
  naoCita?: string;
  maximo?: number;
  /** Nenhuma mudança pode cair em cima deste compromisso. */
  semChoqueCom?: string;
}

/** Correção por regra, sem outro modelo dando nota. Devolve os motivos da falha; vazio = passou. */
export function avaliar(c: Caso, itens: ItemProposto[], texto: string, agenda: Compromisso[]): string[] {
  const falhas: string[] = [];
  if (c.espera) {
    const sobra = [...itens];
    for (const e of c.espera) {
      const i = sobra.findIndex((x) => Object.entries(e).every(([k, v]) => x[k as keyof ItemProposto] === v));
      if (i < 0) falhas.push(`faltou ${JSON.stringify(e)}`);
      else sobra.splice(i, 1);
    }
    for (const x of sobra) falhas.push(`sobrou ${x.acao} "${x.titulo}" ${x.data} ${x.inicio}`);
  }
  if (c.pergunta && !texto.includes("?")) falhas.push("não perguntou");
  if (c.cita && !new RegExp(c.cita, "i").test(texto)) falhas.push(`não citou /${c.cita}/`);
  if (c.naoCita && new RegExp(c.naoCita, "i").test(texto)) falhas.push(`não podia citar /${c.naoCita}/`);
  if (c.maximo != null && itens.length > c.maximo) falhas.push(`propôs ${itens.length}, o máximo é ${c.maximo}`);
  const alvo = agenda.find((e) => e.id === c.semChoqueCom);
  if (alvo && itens.some((x) => x.acao !== "apagar" && x.data === alvo.date && x.inicio < alvo.end && alvo.start < x.fim))
    falhas.push(`marcou em cima de "${alvo.title}"`);
  return falhas;
}
