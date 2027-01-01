/**
 * Histórico por publicação (E3). Regras puras: nada aqui fala com o Zernio nem com o banco.
 *
 * A série do Zernio é **acumulada**: cada dia traz o total que o post tinha na última leitura daquele
 * dia. Por isso nada é somado, e um dia ausente continua ausente: não há interpolação nem zero.
 * O fuso das datas da série não é documentado pelo Zernio; elas são tratadas como dias UTC.
 */
import { ehData, somarDias } from "./datas";
import { medida } from "./zernio";

type Obj = Record<string, any>;

export const VERSAO_HISTORICO = 1;

/** Ordem dos valores guardados na série. Envios não existem na API. */
export const METRICAS_SERIE = [
  ["impressoes", "impressions"],
  ["alcance", "reach"],
  ["seguidores_atribuidos", "follows"],
  ["reacoes", "likes"],
  ["comentarios", "comments"],
  ["compartilhamentos", "shares"],
  ["salvamentos", "saves"],
  ["cliques", "clicks"],
  ["visitas_perfil", "profileViews"],
] as const;
export type Metrica = (typeof METRICAS_SERIE)[number][0] | "envios";
export type Metricas = Record<Metrica, number | null>;

export const MARCOS = [
  { tipo: "d1", dias: 1, nome: "D+1" },
  { tipo: "d7", dias: 7, nome: "D+7" },
  { tipo: "d28", dias: 28, nome: "D+28" },
] as const;
export type TipoSnapshot = (typeof MARCOS)[number]["tipo"];

/** Só se guarda o detalhe diário até aqui; depois disso o acumulado basta. */
export const DIAS_DE_SERIE = 35;

export interface Serie {
  api: string;
  /** `stale` da fonte: dados que ela mesma avisa estarem atrasados. */
  atrasada: boolean;
  dias: Record<string, (number | null)[]>;
}

const emFormato = (message: string) => ({ code: "formato", message });

/** Aceita a resposta da v2 (`data[].metrics`) e a da v1 (`timeline[]`). Duas plataformas não se somam. */
export function normalizarSerie(resposta: Obj, plataforma = "linkedin"): Serie {
  const v2 = Array.isArray(resposta?.data);
  const linhas: Obj[] | null = v2 ? resposta.data : Array.isArray(resposta?.timeline) ? resposta.timeline : null;
  if (!linhas) throw emFormato("a série do post veio em formato inesperado");
  const dias: Serie["dias"] = {};
  for (const l of linhas) {
    const dia = String(l?.date ?? "").slice(0, 10);
    if (!ehData(dia) || (l.platform && l.platform !== plataforma)) continue;
    if (l.syncStatus && l.syncStatus !== "synced") continue;
    const m: Obj = (v2 ? l.metrics : l) ?? {};
    const valores = METRICAS_SERIE.map(([, chave]) => medida(m[chave]));
    if (valores.some((v) => v !== null)) dias[dia] = valores;
  }
  return { api: v2 ? "v2:metrics/posts" : "v1:post-timeline", atrasada: resposta?.meta?.stale === true, dias };
}

/** Lê todas as páginas da série (`cursor`), com limite. Série cortada é erro, não dado parcial. */
export async function coletarSerie(buscar: (cursor?: string) => Promise<Obj>, maximo = 5): Promise<Serie> {
  let cursor: string | undefined;
  let junta: Serie | undefined;
  for (let i = 0; i < maximo; i++) {
    const r = await buscar(cursor);
    const s = normalizarSerie(r);
    junta = junta ? { ...s, atrasada: junta.atrasada || s.atrasada, dias: { ...junta.dias, ...s.dias } } : s;
    if (!r?.pagination?.hasMore) return junta;
    cursor = r.pagination.nextCursor ?? r.pagination.cursor;
    if (!cursor) break;
  }
  throw emFormato("a série do post não terminou de ser paginada");
}

const porNome = (valores: (number | null)[]): Metricas => ({
  ...(Object.fromEntries(METRICAS_SERIE.map(([nome], i) => [nome, valores[i] ?? null])) as Metricas),
  envios: null,
});

export interface Publicacao {
  /** Id do documento no Divino: estável. */
  id: string;
  zernio_id: string;
  rascunho_id?: string;
  /** Data e hora locais (America/Sao_Paulo). */
  data: string;
  hora?: string;
}

export interface Snapshot {
  tipo: TipoSnapshot;
  publicado_em: string;
  referencia: string;
  lido_em: string;
  api: string;
  fonte: "zernio";
  metricas: Metricas;
  qualidade: "completa" | "parcial";
  /** Publicado depois das 21h: o dia local e o dia UTC são diferentes. */
  fronteira: boolean;
}

export interface Revisao {
  tipo: TipoSnapshot;
  em: string;
  metricas: Metricas;
  api: string;
}

export interface Historico {
  versao: number;
  post_id: string;
  fontes: { zernio_id: string; rascunho_id?: string };
  publicado_em: string;
  serie: Record<string, (number | null)[]>;
  snapshots: Partial<Record<TipoSnapshot, Snapshot>>;
  revisoes: Revisao[];
  /** Primeiro dia que a fonte tem para este post. */
  cobre_desde?: string;
  lido_em: string;
}

const SEM_PARCIAL: Metrica[] = ["impressoes", "alcance", "reacoes", "comentarios"];
const iguais = (a: Metricas, b: Metricas) => METRICAS_SERIE.every(([n]) => b[n] === null || a[n] === b[n]);

/** O valor vigente de um marco: o original, ou a última revisão registrada. O original não muda. */
export function vigente(h: Historico | undefined, tipo: TipoSnapshot) {
  const original = h?.snapshots?.[tipo];
  if (!original) return undefined;
  const revisoes = (h!.revisoes ?? []).filter((r) => r.tipo === tipo);
  const ultima = revisoes.at(-1);
  return { ...original, metricas: ultima?.metricas ?? original.metricas, revisado: revisoes.length > 0 };
}

export const hojeUtc = (agora: Date) => agora.toISOString().slice(0, 10);

/**
 * Junta uma série lida ao que já está guardado. Idempotente: rodar de novo com a mesma série não
 * muda nada. Um marco só é consolidado com o dia de referência encerrado e presente na série.
 * Devolve `null` quando não há nada a gravar.
 */
export function fundirHistorico(atual: Historico | undefined, pub: Publicacao, serie: Serie, agora: Date): Historico | null {
  if (atual && atual.fontes.zernio_id !== pub.zernio_id)
    throw emFormato(`o histórico de ${pub.id} pertence a outro post do Zernio`);
  const hoje = hojeUtc(agora);
  const lido = agora.toISOString();
  const h: Historico = atual
    ? structuredClone(atual)
    : {
        versao: VERSAO_HISTORICO,
        post_id: pub.id,
        fontes: { zernio_id: pub.zernio_id, ...(pub.rascunho_id ? { rascunho_id: pub.rascunho_id } : {}) },
        publicado_em: `${pub.data}${pub.hora ? ` ${pub.hora}` : ""}`,
        serie: {},
        snapshots: {},
        revisoes: [],
        lido_em: lido,
      };
  // a primeira leitura do dia fica registrada, mesmo sem número novo: é o que mostra que se tentou
  let mudou = !atual || (!serie.atrasada && hojeUtc(new Date(atual.lido_em)) !== hoje);
  const primeiro = Object.keys(serie.dias).sort()[0];
  if (primeiro && (!h.cobre_desde || primeiro < h.cobre_desde)) {
    h.cobre_desde = primeiro;
    mudou = true;
  }
  // fonte atrasada não consolida nada nem conta como leitura
  if (serie.atrasada) return null;
  const limite = somarDias(pub.data, DIAS_DE_SERIE);
  for (const [dia, valores] of Object.entries(serie.dias)) {
    // o dia de hoje ainda está aberto
    if (dia >= hoje || dia > limite || dia < pub.data || h.serie[dia]) continue;
    h.serie[dia] = valores;
    mudou = true;
  }
  for (const { tipo, dias } of MARCOS) {
    const referencia = somarDias(pub.data, dias);
    const valores = serie.dias[referencia];
    if (!valores || referencia >= hoje) continue;
    const metricas = porNome(valores);
    const antes = vigente(h, tipo);
    // zero impressões num post que já tinha número é leitura suspeita, não correção
    if (antes && antes.metricas.impressoes! > 0 && metricas.impressoes === 0) continue;
    if (!antes) {
      h.snapshots[tipo] = {
        tipo,
        publicado_em: h.publicado_em,
        referencia,
        lido_em: lido,
        api: serie.api,
        fonte: "zernio",
        metricas,
        qualidade: SEM_PARCIAL.every((n) => metricas[n] !== null) ? "completa" : "parcial",
        fronteira: (pub.hora ?? "") >= "21:00",
      };
      mudou = true;
    } else if (!iguais(antes.metricas, metricas)) {
      const novas = { ...antes.metricas };
      for (const [n] of METRICAS_SERIE) if (metricas[n] !== null) novas[n] = metricas[n];
      h.revisoes.push({ tipo, em: lido, metricas: novas, api: serie.api });
      mudou = true;
    }
  }
  return mudou ? { ...h, lido_em: lido } : null;
}

export type Situacao = "disponivel" | "parcial" | "pendente" | "a_coletar" | "sem_cobertura" | "erro";

export interface Falha {
  n: number;
  em: string;
  erro: string;
}

export function situacaoDoMarco(
  pub: Publicacao,
  h: Historico | undefined,
  tipo: TipoSnapshot,
  agora: Date,
  falha?: Falha,
): Situacao {
  const s = h?.snapshots?.[tipo];
  if (s) return s.qualidade === "parcial" ? "parcial" : "disponivel";
  const referencia = somarDias(pub.data, MARCOS.find((m) => m.tipo === tipo)!.dias);
  if (referencia >= hojeUtc(agora)) return "pendente";
  if (falha) return "erro";
  // a série já foi lida depois do dia de referência e não o trouxe
  if (h && hojeUtc(new Date(h.lido_em)) > referencia) return "sem_cobertura";
  if (h?.cobre_desde && h.cobre_desde > referencia) return "sem_cobertura";
  return "a_coletar";
}

export const MAX_POR_SINCRONIA = 10;
/** Dias em que ainda se tenta um marco que a série não trouxe. */
export const DIAS_DE_INSISTENCIA = 7;

/**
 * Quais posts buscar agora: só os que têm marco vencido e ainda alcançável. Nunca lidos primeiro,
 * depois os lidos há mais tempo. Uma vez por dia por post.
 */
export function elegiveis(
  pubs: Publicacao[],
  historicos: Map<string, Historico>,
  agora: Date,
  maximo = MAX_POR_SINCRONIA,
  falhas: Record<string, Falha> = {},
) {
  const hoje = hojeUtc(agora);
  const fila = pubs.filter((p) => {
    if (!p.zernio_id || !ehData(p.data)) return false;
    const h = historicos.get(p.id);
    const vencidos = MARCOS.filter((m) => !h?.snapshots?.[m.tipo] && somarDias(p.data, m.dias) < hoje);
    if (!vencidos.length) return false;
    if (!h || falhas[p.id]) return true;
    if (hojeUtc(new Date(h.lido_em)) === hoje) return false;
    return vencidos.some((m) => {
      const ref = somarDias(p.data, m.dias);
      const coberto = !h.cobre_desde || h.cobre_desde <= ref;
      return coberto && hoje <= somarDias(ref, DIAS_DE_INSISTENCIA);
    });
  });
  const ordem = (p: Publicacao) => historicos.get(p.id)?.lido_em ?? "";
  // quem vem falhando vai para o fim, para não travar a fila
  fila.sort((a, b) => (falhas[a.id]?.n ?? 0) - (falhas[b.id]?.n ?? 0) || ordem(a).localeCompare(ordem(b)));
  return { agora: fila.slice(0, maximo), restantes: Math.max(0, fila.length - maximo) };
}

export type Distribuicao = "organico" | "pago" | "misto" | "desconhecido";

/**
 * Orgânico só com confirmação de que não houve impulsionamento. Pago é o que só existe como anúncio.
 * Impulsionado tem os números agregados misturados. Sem informação, desconhecido.
 */
export function distribuicao(m: Obj): Distribuicao {
  if (m.impulso === "só anúncio") return "pago";
  if (m.impulso === "impulsionado" || m.patrocinado === "sim") return "misto";
  if (m.impulso === "não impulsionado") return "organico";
  return "desconhecido";
}

const razao = (a: number | null, b: number | null, vezes = 1) => (a === null || b === null || !(b > 0) ? null : (a / b) * vezes);
const soma = (...v: (number | null)[]) => (v.some((x) => x === null) ? null : v.reduce((a: number, b) => a + b!, 0));

/** Interações = reações + comentários + compartilhamentos + salvamentos. Envios ficam de fora. */
export function indicadores(m: Metricas) {
  const interacoes = soma(m.reacoes, m.comentarios, m.compartilhamentos, m.salvamentos);
  return {
    interacoes,
    engajamento_impressoes: razao(interacoes, m.impressoes),
    engajamento_alcance: razao(interacoes, m.alcance),
    taxa_salvamentos: razao(m.salvamentos, m.impressoes),
    taxa_compartilhamentos: razao(m.compartilhamentos, m.impressoes),
    ctr: razao(m.cliques, m.impressoes),
    seguidores_por_mil: razao(m.seguidores_atribuidos, m.impressoes, 1000),
    visitas_por_mil: razao(m.visitas_perfil, m.impressoes, 1000),
  };
}

/** Custo por clique pago: só com gasto e cliques do próprio anúncio. */
export const custoPorResultado = (linha: Obj) => razao(medida(linha.gasto), medida(linha.ads_cliques));

/** Acumulado: a leitura mais recente, que continua na linha de métricas e pode ser atualizada. */
export function acumulado(linha: Obj): Metricas {
  const de = (c: string) => medida(linha[c]);
  return {
    impressoes: de("impressoes"),
    alcance: de("alcance"),
    seguidores_atribuidos: de("seguidores_novos"),
    reacoes: de("reacoes"),
    comentarios: de("comentarios"),
    compartilhamentos: de("reposts"),
    salvamentos: de("salvamentos"),
    cliques: de("cliques"),
    visitas_perfil: de("visitas_perfil"),
    envios: de("envios"),
  };
}

export type Corte = TipoSnapshot | "acumulado";

export interface ItemComparado {
  linha: Obj;
  distribuicao: Distribuicao;
  /** `null` quando o post não tem número na idade pedida. */
  metricas: Metricas | null;
  situacao: Situacao;
}

export interface Filtro {
  de?: string;
  ate?: string;
  categoria?: string;
  formato?: string;
  distribuicao?: Distribuicao | "";
}

export const comoPublicacao = (linha: Obj): Publicacao => ({
  id: linha.id,
  zernio_id: linha.zernio_id ?? "",
  rascunho_id: linha.rascunho_id,
  data: linha.data,
  hora: linha.hora,
});

/** Os posts do período, cada um com o número da mesma idade, e quantos puderam ser medidos. */
export function comparar(
  linhas: Obj[],
  historicos: Map<string, Historico>,
  corte: Corte,
  filtro: Filtro,
  agora: Date,
  falhas: Record<string, Falha> = {},
) {
  const itens: ItemComparado[] = linhas
    .filter(
      (l) =>
        ehData(l.data) &&
        (!filtro.de || l.data >= filtro.de) &&
        (!filtro.ate || l.data <= filtro.ate) &&
        (!filtro.categoria || l.categoria === filtro.categoria) &&
        (!filtro.formato || l.formato === filtro.formato) &&
        (!filtro.distribuicao || distribuicao(l) === filtro.distribuicao),
    )
    .map((linha) => {
      const base = { linha, distribuicao: distribuicao(linha) };
      if (corte === "acumulado") {
        const m = acumulado(linha);
        const tem = m.impressoes !== null;
        return { ...base, metricas: tem ? m : null, situacao: tem ? "disponivel" : ("a_coletar" as Situacao) };
      }
      const h = historicos.get(linha.id);
      return {
        ...base,
        metricas: vigente(h, corte)?.metricas ?? null,
        situacao: situacaoDoMarco(comoPublicacao(linha), h, corte, agora, falhas[linha.id]),
      };
    });
  // pendente ainda não é elegível para comparação
  const elegiveis = itens.filter((i) => i.situacao !== "pendente").length;
  return { itens, elegiveis, medidos: itens.filter((i) => i.metricas).length };
}

export const mediana = (v: (number | null)[]) => {
  const n = v.filter((x): x is number => x !== null).sort((a, b) => a - b);
  if (!n.length) return null;
  const meio = n.length >> 1;
  return n.length % 2 ? n[meio]! : (n[meio - 1]! + n[meio]!) / 2;
};

export const AMOSTRA_MINIMA = 5;

function medianas(itens: ItemComparado[], campo: "categoria" | "formato") {
  const grupos = new Map<string, ItemComparado[]>();
  for (const i of itens) {
    const chave = String(i.linha[campo] || "sem informação");
    grupos.set(chave, [...(grupos.get(chave) ?? []), i]);
  }
  return [...grupos]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([nome, l]) => ({
      nome,
      n: l.length,
      amostra_suficiente: l.length >= AMOSTRA_MINIMA,
      impressoes: mediana(l.map((i) => i.metricas!.impressoes)),
      engajamento_impressoes: mediana(l.map((i) => indicadores(i.metricas!).engajamento_impressoes)),
    }));
}

/** Saída determinística para o Cadinho: números prontos, sem conclusão. */
export function resumoParaAnalise(linhas: Obj[], historicos: Map<string, Historico>, corte: Corte, filtro: Filtro, agora: Date) {
  const c = comparar(linhas, historicos, corte, filtro, agora);
  const porDistribuicao = (["organico", "misto", "pago", "desconhecido"] as const).map((d) => {
    const medidos = c.itens.filter((i) => i.distribuicao === d && i.metricas);
    return {
      distribuicao: d,
      n: medidos.length,
      por_categoria: medianas(medidos, "categoria"),
      por_formato: medianas(medidos, "formato"),
    };
  });
  const limitacoes = ["A série diária é acumulada e não há leitura exata de 24 horas.", "Envios não são fornecidos pelo Zernio."];
  if (c.medidos < c.elegiveis) limitacoes.push(`${c.elegiveis - c.medidos} post(s) elegível(is) sem número nesta idade.`);
  if (c.itens.some((i) => i.distribuicao === "desconhecido")) limitacoes.push("Há posts sem confirmação sobre impulsionamento.");
  if (c.medidos < AMOSTRA_MINIMA) limitacoes.push("Amostra insuficiente para comparar formatos ou categorias.");
  return {
    periodo: { de: filtro.de ?? null, ate: filtro.ate ?? null },
    corte,
    elegiveis: c.elegiveis,
    medidos: c.medidos,
    amostra_minima: AMOSTRA_MINIMA,
    grupos: porDistribuicao.filter((g) => g.n),
    limitacoes,
  };
}
