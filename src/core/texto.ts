export const normalizar = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** "[FÍSICO] 🏋️ Academia" e "academia" são o mesmo compromisso. */
export const chaveTitulo = (s: unknown) =>
  normalizar(String(s ?? "").replace(/^\s*\[[^\]]*\]\s*/, ""))
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** O importador grava a categoria do radar como "Muse · mini-aula". */
export const ehMiniAula = (categoria: unknown): boolean => /(^|· )mini-aula$/.test(String(categoria ?? "").trim());

const CANAIS_DE_ARTIGO = ["medium", "medium_titulo", "devto", "devto_titulo"] as const;
const ORIGEM_NO_MUSE = ["validacao", "muse_id", "muse_arquivo", "muse_criado_em"] as const;
/** Planejamento e proveniência que seguem para o rascunho quando o item veio do Muse. */
const PLANEJAMENTO_DO_MUSE = [
  "muse_tipo",
  "codigo",
  "tipo_publicacao",
  "aviso",
  "pilar",
  "serie",
  "formato",
  "objetivo",
  "prioridade",
  "idioma",
  "canal",
  "experimento",
  "semana_editorial",
  "hora_planejada",
  "url",
  "fonte",
] as const;
/** Sem categoria própria, o formato do planejamento decide. */
const PELO_FORMATO: Record<string, string> = { Artigo: "artigo", "Microaula visual": "mini-aula" };

/**
 * O que uma pauta, ideia ou nota leva para o rascunho quando vira post. A categoria "Muse · artigo"
 * continua artigo, os textos do Medium e do dev.to vão junto e o link só entra no texto se ainda não
 * estiver lá.
 */
export function rascunhoDaPauta(x: Record<string, any>, colecao: string, categorias: string[]) {
  const doRadar = String(x.categoria ?? "")
    .replace(/^Muse\s*·\s*/, "")
    .trim();
  const categoria =
    colecao === "projetos"
      ? "projeto"
      : ehMiniAula(x.categoria)
        ? "mini-aula"
        : categorias.includes(doRadar)
          ? doRadar
          : (x.muse_id && PELO_FORMATO[x.formato]) || "novidade";
  const texto = [x.gancho || x.angulo || "", x.resumo || x.texto || ""].filter(Boolean).join("\n\n");
  const linkedin = x.url && !texto.includes(x.url) ? [texto, x.url].filter(Boolean).join("\n\n") : texto;
  const campos = [...CANAIS_DE_ARTIGO, ...ORIGEM_NO_MUSE, ...(x.muse_id ? PLANEJAMENTO_DO_MUSE : [])];
  const extras = Object.fromEntries(campos.filter((k) => x[k]).map((k) => [k, x[k]]));
  return { categoria, linkedin, ...extras };
}
