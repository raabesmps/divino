import { sobrepoe, type Compromisso } from "./agenda";
import { diasEntre, ehData, ehHora } from "./datas";
import { chaveTitulo } from "./texto";

export type Acao = "criar" | "mudar" | "apagar";

export interface ItemProposto {
  acao: Acao;
  id: string;
  titulo: string;
  data: string;
  inicio: string;
  fim: string;
  cor: string;
  descricao: string;
  local: string;
  antes?: string;
  aviso?: string;
  velho?: Pick<Compromisso, "title" | "date" | "start" | "end" | "color">;
}

const LIMITE = 60;
const br = (d: string) => d.split("-").reverse().join("/").slice(0, 5);

/**
 * Primeira trava: o que a IA (ou o ChatGPT, no plano B) mandou faz sentido?
 * Lança erro com texto que o próprio modelo consegue ler e corrigir.
 */
export function validarItens(
  itens: unknown,
  ctx: { conhecidos: Map<string, Compromisso>; hoje: string; cores: Record<string, unknown>; soLeitura: string },
): ItemProposto[] {
  if (!Array.isArray(itens) || !itens.length) throw new Error("Lista vazia.");
  if (itens.length > LIMITE) throw new Error(`Máximo de ${LIMITE} mudanças por vez.`);
  const vistos = new Set<string>();
  return itens.map((x, n) => {
    const w = `Item ${n + 1}: `;
    if (!x || !["criar", "mudar", "apagar"].includes(x.acao)) throw new Error(`${w}ação inválida.`);
    const old = x.acao === "criar" ? undefined : ctx.conhecidos.get(String(x.id ?? ""));
    if (x.acao !== "criar") {
      if (!old) throw new Error(`${w}id desconhecido. Use ver_agenda antes.`);
      if (old.outra) throw new Error(`${w}esse compromisso é da agenda ${ctx.soLeitura}, que é só leitura.`);
      if (vistos.has(old.id)) throw new Error(`${w}esse compromisso já está nesta lista.`);
      vistos.add(old.id);
    }
    const o: ItemProposto = {
      acao: x.acao,
      id: old?.id ?? "",
      titulo: String(x.titulo || old?.title || "")
        .trim()
        .slice(0, 200),
      data: String(x.data || old?.date || ""),
      inicio: String(x.inicio ?? old?.start ?? ""),
      fim: String(x.fim ?? old?.end ?? ""),
      cor: ctx.cores[x.cor] ? String(x.cor) : (old?.color ?? ""),
      descricao: String(x.descricao || "").slice(0, 4000),
      local: String(x.local || "").slice(0, 200),
    };
    if (!o.titulo) throw new Error(`${w}falta o título.`);
    if (!ehData(o.data)) throw new Error(`${w}data inválida.`);
    if (o.acao !== "apagar") {
      if (o.inicio && (!ehHora(o.inicio) || !ehHora(o.fim) || o.fim <= o.inicio))
        throw new Error(`${w}horário inválido: use HH:MM, com o fim depois do começo no mesmo dia.`);
      if (o.data < ctx.hoje && o.data !== old?.date) throw new Error(`${w}essa data já passou.`);
    }
    if (old && o.acao === "mudar") {
      const hora = old.start ? ` ${old.start} às ${old.end}` : "";
      o.antes = `${old.title !== o.titulo ? `${old.title}, ` : ""}${br(old.date)}${hora}`;
      o.velho = { title: old.title, date: old.date, start: old.start, end: old.end, color: old.color };
    }
    return o;
  });
}

/** Período que precisa ser lido da agenda para conferir a proposta. */
export function periodo(itens: ItemProposto[], maxDias = 60) {
  const ds = itens.map((i) => i.data).sort();
  const de = ds[0],
    ate = ds[ds.length - 1];
  if (diasEntre(de, ate) > maxDias) throw new Error(`As mudanças cobrem mais de ${maxDias} dias. Divida em partes.`);
  return { de, ate };
}

/** Segunda trava: contra a agenda real, já descontando o que a proposta tira do lugar. */
export function marcarChoques(itens: ItemProposto[], agenda: Compromisso[]): string[] {
  const saem = new Set(itens.filter((o) => o.id).map((o) => o.id));
  const ficam = agenda.filter((e) => !saem.has(e.id));
  const avisos: string[] = [];
  itens.forEach((o, i) => {
    if (o.acao === "apagar" || !o.inicio) return;
    const eu = { start: o.inicio, end: o.fim };
    const bate = [
      ...ficam
        .filter((e) => !e.all && !e.free && e.date === o.data && sobrepoe(eu, e))
        .map((e) => `${e.title} (${e.start} às ${e.end})`),
      ...itens
        .filter(
          (q, j) =>
            j !== i && q.acao !== "apagar" && q.inicio && q.data === o.data && sobrepoe(eu, { start: q.inicio, end: q.fim }),
        )
        .map((q) => `${q.titulo} (${q.inicio} às ${q.fim}), desta lista`),
    ];
    const igual = (e: Compromisso) => e.date === o.data && e.start === o.inicio && chaveTitulo(e.title) === chaveTitulo(o.titulo);
    if (o.acao === "criar" && ficam.some(igual)) bate.unshift("já existe um igual");
    if (bate.length) {
      o.aviso = `Bate com ${bate.join("; ")}`;
      avisos.push(`${o.titulo} em ${o.data}: ${o.aviso}`);
    }
  });
  return avisos;
}
