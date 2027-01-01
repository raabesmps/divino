/**
 * Operação editorial: ciclo, calendário, materiais, banco de ideias e experimentos.
 * Só regras, sem tela e sem banco. Nada aqui aprova, agenda ou publica: esses passos continuam
 * sendo cliques de uma pessoa nos fluxos que já existem.
 */
import { diasEntre, ehData, ehHora, somarDias } from "./datas";
import { comparar, estatistica, indicadores, type Corte, type Historico, type ItemComparado, type Situacao } from "./historico";
import { metaDoMes, type Projeto } from "./projeto5k";
import { normalizar } from "./texto";
import { digitos, rascunhosDoPost } from "./zernio";

type Obj = Record<string, any>;

/* ---------- ciclo ---------- */
export const ETAPAS = [
  ["ideia", "Ideia"],
  ["selecionada", "Selecionada"],
  ["producao", "Em produção"],
  ["revisao", "Revisão técnica"],
  ["visual", "Produção visual"],
  ["aprovacao", "Aguardando aprovação"],
  ["aprovada", "Aprovada"],
  ["agendada", "Agendada"],
  ["publicada", "Publicada"],
] as const;
export const PARADAS = [
  ["adiada", "Adiada"],
  ["cancelada", "Cancelada"],
] as const;
export type Etapa = (typeof ETAPAS)[number][0] | (typeof PARADAS)[number][0];
export const nomeDaEtapa = (e: Etapa) => [...ETAPAS, ...PARADAS].find(([k]) => k === e)?.[1] ?? e;

/** Etapas que uma pessoa escolhe na própria pauta, antes da aprovação. */
export const ETAPAS_DA_PAUTA = ["producao", "revisao", "visual", "aprovacao"] as const;
/** Etapas da ideia enquanto ela não virou rascunho. */
export const ETAPAS_DA_IDEIA = ["ideia", "selecionada"] as const;

export function etapaDaPauta(r: Obj): Etapa {
  if (r.status === "publicado") return "publicada";
  if (r.status === "descartado") return "cancelada";
  if (r.status === "agendado") return "agendada";
  if (r.adiado) return "adiada";
  if (r.status === "aprovado") return "aprovada";
  return (ETAPAS_DA_PAUTA as readonly string[]).includes(r.etapa) ? r.etapa : "producao";
}

export const chaveDaIdeia = (i: Obj) => `${i._c ?? "ideias"}/${i.id}`;

/** O rascunho vivo que nasceu da ideia: é ele quem manda na etapa, para não haver dois controles. */
export const rascunhoDaIdeia = (i: Obj, rascunhos: Obj[]) =>
  rascunhos.find((r) => r.origem === chaveDaIdeia(i) && r.status !== "descartado");

export function etapaDaIdeia(i: Obj, rascunhos: Obj[]): Etapa {
  const r = rascunhoDaIdeia(i, rascunhos);
  if (r) return etapaDaPauta(r);
  if (i.status === "descartado") return "cancelada";
  if (i.adiado) return "adiada";
  return i.etapa === "selecionada" || i.status === "usado" ? "selecionada" : "ideia";
}

export type Mudanca = { patch: Obj } | { erro: string };
export interface Pedido {
  para: Etapa | "reativar";
  motivo?: string;
  /** Novo dia planejado, quando for adiar. */
  data?: string;
  agora: Date;
}

const NAO_APROVA = "Aprovar, agendar e publicar só pelos botões do post, com a sua confirmação.";

/**
 * Muda a etapa de uma ideia ou pauta. Devolve só os campos a gravar, ou o motivo da recusa.
 * Nunca leva a “aprovada”, “agendada” ou “publicada”, e nunca mexe no que já está agendado.
 */
export function mudarEtapa(item: Obj, tipo: "ideia" | "pauta", atual: Etapa, p: Pedido): Mudanca {
  const motivo = String(p.motivo ?? "").trim();
  if (atual === "publicada") return { erro: "O post já foi publicado; a etapa dele não muda." };
  if (atual === "agendada") return { erro: "Está agendado. Cancele o agendamento no post antes de mudar a etapa." };
  if (["aprovada", "agendada", "publicada"].includes(p.para)) return { erro: NAO_APROVA };
  const registro = (para: string) => [
    ...(Array.isArray(item.historico_editorial) ? item.historico_editorial : []).slice(-29),
    { em: p.agora.toISOString(), de: atual, para, ...(motivo ? { motivo } : {}) },
  ];

  if (p.para === "adiada" || p.para === "cancelada") {
    if (!motivo) return { erro: "Escreva o motivo." };
    if (p.data && !ehData(p.data)) return { erro: "Data inválida." };
    if (p.para === "cancelada")
      return {
        patch: {
          status: "descartado",
          adiado: null,
          cancelamento: { motivo, em: p.agora.toISOString() },
          historico_editorial: registro("cancelada"),
        },
      };
    return {
      patch: {
        adiado: { motivo, em: p.agora.toISOString(), de: item.dia_sugerido ?? "" },
        ...(p.data ? { dia_sugerido: p.data } : {}),
        historico_editorial: registro("adiada"),
      },
    };
  }

  if (p.para === "reativar") {
    if (atual !== "adiada" && atual !== "cancelada") return { erro: "Não há o que reativar." };
    const volta = atual === "cancelada" ? { status: tipo === "pauta" ? "rascunho" : "novo" } : {};
    return { patch: { ...volta, adiado: null, cancelamento: null, historico_editorial: registro("reativada") } };
  }

  if (atual === "adiada" || atual === "cancelada") return { erro: "Reative antes de mudar a etapa." };
  if (tipo === "ideia") {
    if (!(ETAPAS_DA_IDEIA as readonly string[]).includes(p.para))
      return { erro: "Para produzir, use “Virar rascunho”: assim a ideia não é duplicada." };
    return { patch: { etapa: p.para, historico_editorial: registro(p.para) } };
  }
  if (atual === "aprovada") return { erro: "Já está aprovada. Volte para rascunho no post para mudar a etapa." };
  if (!(ETAPAS_DA_PAUTA as readonly string[]).includes(p.para)) return { erro: "Essa etapa não vale para um post." };
  return { patch: { etapa: p.para, historico_editorial: registro(p.para) } };
}

/**
 * O que, se mudar, derruba a aprovação. Num post já agendado vale o que foi para a fila (texto e
 * primeiro comentário do LinkedIn); num aprovado valem também os textos do Medium e do dev.to.
 */
export const assinaturaDaAprovacao = (o: Obj) =>
  ["linkedin", "primeiro_comentario", ...(o.status === "agendado" ? [] : ["medium_titulo", "medium", "devto_titulo", "devto"])]
    .map((k) => String(o[k] ?? "").replace(/\r\n/g, "\n"))
    .join("\u0000");

/* ---------- materiais ---------- */
export const MATERIAIS = [
  ["versao_pt", "Versão em português"],
  ["versao_en", "Versão em inglês"],
  ["capa", "Capa"],
  ["gif", "GIF"],
  ["diagramas", "Diagramas"],
  ["imagens", "Imagens internas"],
  ["alt", "Texto alternativo ou descrição acessível"],
  ["didatico", "GIF ou diagrama didático"],
  ["visual_interno", "Imagens ou diagramas internos"],
  ["imagem_idiomas", "Imagens com texto no idioma de cada versão"],
  ["fontes", "Fontes"],
  ["links_artigos", "Links dos artigos"],
  ["primeiro_comentario", "Primeiro comentário"],
  ["episodio", "Numeração do episódio"],
  ["revisao_tecnica", "Revisão técnica"],
  ["revisao_editorial", "Revisão editorial"],
] as const;
export type Material = (typeof MATERIAIS)[number][0];

export const OBRIGATORIOS: Record<string, Material[]> = {
  "mini-aula": ["versao_pt", "didatico", "alt", "revisao_tecnica", "revisao_editorial"],
  artigo: ["versao_pt", "versao_en", "capa", "visual_interno", "alt", "fontes", "revisao_tecnica", "revisao_editorial"],
  novidade: ["versao_pt", "fontes", "revisao_editorial"],
  projeto: ["versao_pt", "capa", "primeiro_comentario", "revisao_editorial"],
  espontânea: ["versao_pt"],
};

/** Itens que se cumprem com qualquer um dos dois. */
const QUALQUER_UM: Partial<Record<Material, Material[]>> = {
  didatico: ["gif", "diagramas"],
  visual_interno: ["imagens", "diagramas"],
};

const LACUNA = /\[\s*(conta aqui|tell it here|inserir|preencher|completar|insert\b|add\b|link\b|N\])[^\]\n]*\]?/i;
const pronto = (t: unknown) => !!String(t ?? "").trim() && !LACUNA.test(String(t));

/** O que dá para saber olhando o próprio post; o resto só com marcação de quem revisou. */
const VISIVEL: Partial<Record<Material, (r: Obj) => boolean>> = {
  versao_pt: (r) => pronto(r.linkedin),
  versao_en: (r) => pronto(r.devto),
  primeiro_comentario: (r) => pronto(r.primeiro_comentario),
  links_artigos: (r) => /^https:\/\//.test(r.medium_url ?? "") || /^https:\/\//.test(r.devto_url ?? ""),
  episodio: (r) => Number(r.episodio) > 0,
};

export interface ItemDeMaterial {
  id: Material;
  nome: string;
  obrigatorio: boolean;
  situacao: "ok" | "na" | "falta";
  automatico: boolean;
  justificativa: string;
}

/**
 * O que falta para a entrega. “Não se aplica” num item obrigatório só vale com justificativa. Post
 * que já estava agendado ou publicado e nunca teve marcação não é cobrado depois.
 */
export function checklist(r: Obj, obrigatorios: Record<string, Material[]> = OBRIGATORIOS) {
  const exigidos = new Set<Material>(obrigatorios[r.categoria] ?? ["versao_pt"]);
  // conteúdo em duas línguas: a imagem com texto também precisa das duas
  if (pronto(r.devto)) exigidos.add("imagem_idiomas");
  const marcas: Obj = r.materiais ?? {};
  const excecoes: Obj = r.excecoes ?? {};
  const avaliado = !(["agendado", "publicado"].includes(r.status) && !Object.keys(marcas).length);
  const feito = (id: Material): boolean => {
    const auto = VISIVEL[id];
    return auto ? auto(r) : marcas[id] === "ok" || !!QUALQUER_UM[id]?.some((x) => marcas[x] === "ok");
  };
  const itens: ItemDeMaterial[] = MATERIAIS.map(([id, nome]) => {
    const obrigatorio = exigidos.has(id);
    const justificativa = String(excecoes[id] ?? "").trim();
    const dispensado = marcas[id] === "na" && (!obrigatorio || !!justificativa);
    const situacao = dispensado ? "na" : marcas[id] !== "na" && feito(id) ? "ok" : "falta";
    return { id, nome, obrigatorio, situacao, automatico: !!VISIVEL[id], justificativa };
  });
  const faltam = avaliado ? itens.filter((i) => i.obrigatorio && i.situacao === "falta") : [];
  return { itens, faltam, completa: faltam.length === 0, avaliado };
}

/* ---------- configuração ---------- */
export interface DiaDaSemana {
  /** 0 = segunda … 6 = domingo. */
  dia: number;
  nome: string;
  /** Hipótese de horário, em BRT; vazio quando ainda não há. */
  hora: string;
}
export interface MesDoPlano {
  mes: string;
  tema: string;
}
export interface ConfigEditorial {
  pilares: string[];
  series: string[];
  semana: DiaDaSemana[];
  plano: MesDoPlano[];
  obrigatorios: Record<string, Material[]>;
}

const PLANO = [
  "Horários de publicação",
  "Formatos de conteúdo",
  "Estilos de abertura",
  "Utilidade dos diagramas e GIFs",
  "Conteúdo técnico bilíngue",
  "Chamadas para interação",
  "Frequência de publicação",
  "Projetos autorais e devlogs",
  "Séries técnicas recorrentes",
  "Conteúdo de carreira e autoridade",
  "Profundidade dos conteúdos",
  "Replicação dos formatos mais promissores",
];

export const CONFIG_EDITORIAL: ConfigEditorial = {
  pilares: [
    "Engenharia de software e arquitetura",
    "Mini-aulas técnicas",
    "IA e agentes",
    "Projetos autorais e construção em público",
    "Carreira e experiências profissionais",
    "Humor e personalidade",
    "Repertório, livros e aprendizados",
  ],
  series: [],
  semana: [
    "Mini-aula técnica exclusiva do LinkedIn",
    "Conteúdo curto, humor ou carreira",
    "Artigo técnico, com versões em português e inglês",
    "Dica técnica, opinião ou descoberta",
    "Projetos autorais e devlogs",
    "Conteúdo pessoal, carreira ou repertório",
    "Planejamento e avaliação",
  ].map((nome, dia) => ({ dia, nome, hora: "" })),
  plano: PLANO.map((tema, i) => ({ mes: `2027-${String(i + 1).padStart(2, "0")}`, tema })),
  obrigatorios: OBRIGATORIOS,
};

const linhas = (v: unknown, padrao: string[]) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : padrao);

/** O que foi salvo vale por cima do padrão; campo ausente ou estragado volta ao padrão. */
export function lerConfigEditorial(salvo?: Obj | null): ConfigEditorial {
  const p = CONFIG_EDITORIAL;
  const s = salvo ?? {};
  return {
    pilares: linhas(s.pilares, p.pilares),
    series: linhas(s.series, p.series),
    semana: p.semana.map((v) => {
      const x = Array.isArray(s.semana) ? s.semana.find((y: Obj) => y?.dia === v.dia) : null;
      return {
        dia: v.dia,
        nome: String(x?.nome ?? v.nome),
        hora: x && ehHora(x.hora) ? x.hora : v.hora,
      };
    }),
    plano: p.plano.map((m) => ({
      mes: m.mes,
      tema: String((Array.isArray(s.plano) ? s.plano.find((y: Obj) => y?.mes === m.mes)?.tema : null) ?? m.tema),
    })),
    obrigatorios: { ...p.obrigatorios, ...(s.obrigatorios ?? {}) },
  };
}

/** Troca o tema de um mês do plano sem perder o que estava antes. */
export function revisarPlano(salvo: Obj | null | undefined, mes: string, tema: string, agora: Date): Obj {
  const atual = lerConfigEditorial(salvo);
  const antes = atual.plano.find((m) => m.mes === mes);
  const novo = tema.trim();
  if (!antes || !novo || antes.tema === novo) return { ...(salvo ?? {}) };
  return {
    ...(salvo ?? {}),
    plano: atual.plano.map((m) => (m.mes === mes ? { mes, tema: novo } : m)),
    plano_historico: [...((salvo?.plano_historico as Obj[]) ?? []), { em: agora.toISOString(), mes, de: antes.tema, para: novo }],
  };
}

/* ---------- agendamentos feitos fora do painel ---------- */
export interface Externo {
  zernio_id: string;
  /** Chave que o painel manda ao agendar; serve para reconhecer o que é dele. */
  externalId: string;
  data: string;
  hora: string;
  trecho: string;
}

/** Os agendados do LinkedIn lidos do Zernio, só com o necessário para identificar. */
export function lerAgendados(posts: Obj[], emSaoPaulo: (iso: string) => string[]): Externo[] {
  return posts.flatMap((p) => {
    const linkedin = (p.platforms ?? []).find((x: Obj) => x.platform === "linkedin");
    if (p.status !== "scheduled" || !p._id || !linkedin) return [];
    const [data = "", hora = ""] = emSaoPaulo(linkedin.scheduledFor || p.scheduledFor);
    const trecho = String(p.content ?? "")
      .trim()
      .split("\n")[0]!
      .slice(0, 70);
    return ehData(data) ? [{ zernio_id: String(p._id), externalId: String(p.externalId ?? ""), data, hora, trecho }] : [];
  });
}

/** O que está agendado e não tem post no painel. Nada é criado a partir disto. */
export const semPostNoPainel = (itens: Externo[], rascunhos: Obj[], hoje: string) =>
  itens.filter(
    (x) =>
      x.data >= hoje &&
      !rascunhos.some(
        (r) => r.zernio_id === x.zernio_id || (!!x.externalId && (r.zernio_chave === x.externalId || r.id === x.externalId)),
      ),
  );

/* ---------- calendário ---------- */
export type Natureza = "pauta" | "ideia" | "experimento" | "marco" | "externo";
export interface ItemDoCalendario {
  natureza: Natureza;
  data: string;
  hora: string;
  titulo: string;
  id: string;
  colecao: string;
  etapa: Etapa | "";
  /** O que existe de fato fora do planejamento. Vazio = é só plano. */
  real: "" | "zernio" | "fora" | "publicado";
  pilar: string;
  canais: string[];
  experimentos: string[];
}

export const dataPlanejada = (r: Obj): string => [r.agendar_data, r.dia_sugerido, r.publicado_em].find((d) => ehData(d)) ?? "";

export const horaPlanejada = (r: Obj): string => [r.agendar_hora, r.hora_planejada].find((h) => ehHora(h)) ?? "";

const canaisDe = (r: Obj) =>
  r.categoria === "artigo"
    ? ["linkedin", ...["medium", "devto"].filter((c) => r[`${c}_status`] !== "cancelado")]
    : r.categoria === "projeto" && r.medium
      ? ["linkedin", "medium"]
      : ["linkedin"];

export interface FontesDoCalendario {
  rascunhos: Obj[];
  /** Ideias e tópicos do Radar, com `_c` dizendo de onde vieram. */
  ideias: Obj[];
  experimentos: Experimento[];
  projeto?: Projeto | null;
  externos?: Externo[];
}

/** Tudo que tem data, em ordem. Duas coisas no mesmo dia e hora continuam sendo duas. */
export function itensDoCalendario(f: FontesDoCalendario): ItemDoCalendario[] {
  const doPost = (id: string) => f.experimentos.filter((e) => e.posts.includes(id)).map((e) => e.id);
  const vistos = new Set<string>();
  const itens: ItemDoCalendario[] = [];
  const por = (i: ItemDoCalendario) => {
    const chave = `${i.natureza}:${i.colecao}:${i.id}`;
    if (i.data && !vistos.has(chave)) {
      vistos.add(chave);
      itens.push(i);
    }
  };
  for (const r of f.rascunhos)
    por({
      natureza: "pauta",
      data: dataPlanejada(r),
      hora: horaPlanejada(r),
      titulo: r.titulo || String(r.linkedin ?? "").slice(0, 60) || "Sem título",
      id: r.id,
      colecao: "rascunhos",
      etapa: etapaDaPauta(r),
      real: r.status === "publicado" ? "publicado" : r.status === "agendado" ? (r.zernio_id ? "zernio" : "fora") : "",
      pilar: r.pilar ?? "",
      canais: canaisDe(r),
      experimentos: doPost(r.id),
    });
  for (const i of f.ideias) {
    if (rascunhoDaIdeia(i, f.rascunhos)) continue;
    if (!ehData(i.dia_sugerido) || (i.status === "descartado" && !i.cancelamento)) continue;
    por({
      natureza: "ideia",
      data: i.dia_sugerido,
      hora: horaPlanejada(i),
      titulo: i.titulo || "Sem título",
      id: i.id,
      colecao: i._c ?? "ideias",
      etapa: etapaDaIdeia(i, f.rascunhos),
      real: "",
      pilar: i.pilar ?? "",
      canais: i.canal ? [i.canal] : [],
      experimentos: i.experimento ? [i.experimento] : [],
    });
  }
  for (const x of f.externos ?? [])
    por({
      natureza: "externo",
      data: x.data,
      hora: x.hora,
      titulo: x.trecho || "Sem texto",
      id: x.zernio_id,
      colecao: "zernio",
      etapa: "agendada",
      real: "zernio",
      pilar: "",
      canais: ["linkedin"],
      experimentos: [],
    });
  const marco = (data: string, titulo: string, id: string, natureza: Natureza = "marco") =>
    por({
      natureza,
      data,
      hora: "",
      titulo,
      id,
      colecao: natureza === "experimento" ? "experimentos" : "projeto5k",
      etapa: "",
      real: "",
      pilar: "",
      canais: [],
      experimentos: natureza === "experimento" ? [id.split("#")[0]] : [],
    });
  for (const e of f.experimentos) {
    if (e.status === "cancelado") continue;
    if (ehData(e.inicio)) marco(e.inicio, `Começa: ${e.titulo}`, `${e.id}#inicio`, "experimento");
    if (ehData(e.fim)) marco(e.fim, `Avaliar: ${e.titulo}`, `${e.id}#fim`, "experimento");
  }
  const p = f.projeto;
  if (p)
    for (let mes = 1; mes <= 12; mes++) {
      const ano = p.inicio.slice(0, 4);
      const ultimo = somarDias(mes === 12 ? `${Number(ano) + 1}-01-01` : `${ano}-${String(mes + 1).padStart(2, "0")}-01`, -1);
      if (ultimo >= p.inicio && ultimo <= p.fim) marco(ultimo, `Meta do mês: ${metaDoMes(p, mes)} seguidores`, `meta-${mes}`);
    }
  return itens.sort(
    (a, b) =>
      a.data.localeCompare(b.data) ||
      (a.hora || "99").localeCompare(b.hora || "99") ||
      a.titulo.localeCompare(b.titulo) ||
      a.id.localeCompare(b.id),
  );
}

export interface FiltroEditorial {
  etapa?: string;
  pilar?: string;
  canal?: string;
  experimento?: string;
}

/** Marcos ficam sempre visíveis; os filtros valem para ideias, pautas e experimentos. */
export const filtrarItens = (itens: ItemDoCalendario[], f: FiltroEditorial) =>
  itens.filter(
    (i) =>
      i.natureza === "marco" ||
      ((!f.etapa || i.etapa === f.etapa) &&
        (!f.pilar || i.pilar === f.pilar) &&
        (!f.canal || i.canais.includes(f.canal)) &&
        (!f.experimento || i.experimentos.includes(f.experimento))),
  );

export interface ResumoDoMes {
  mes: string;
  dias: { data: string; itens: ItemDoCalendario[] }[];
  total: number;
  agendadas: number;
  publicadas: number;
}

export function resumoAnual(itens: ItemDoCalendario[], ano: number): ResumoDoMes[] {
  const porDia = new Map<string, ItemDoCalendario[]>();
  for (const i of itens) porDia.set(i.data, [...(porDia.get(i.data) ?? []), i]);
  return Array.from({ length: 12 }, (_, m) => {
    const mes = `${ano}-${String(m + 1).padStart(2, "0")}`;
    const proximo = m === 11 ? `${ano + 1}-01-01` : `${ano}-${String(m + 2).padStart(2, "0")}-01`;
    const dias = Array.from({ length: diasEntre(`${mes}-01`, proximo) }, (_, d) => {
      const data = somarDias(`${mes}-01`, d);
      return { data, itens: porDia.get(data) ?? [] };
    });
    const pautas = dias.flatMap((d) => d.itens).filter((i) => i.natureza === "pauta" && i.etapa !== "cancelada");
    return {
      mes,
      dias,
      total: pautas.length,
      agendadas: pautas.filter((i) => i.etapa === "agendada").length,
      publicadas: pautas.filter((i) => i.etapa === "publicada").length,
    };
  });
}

/* ---------- banco de ideias ---------- */
export const PRIORIDADES = ["alta", "média", "baixa"] as const;
export const FORMATOS = ["texto", "imagem", "carrossel", "vídeo", "GIF", "artigo", "enquete"] as const;
export const IDIOMAS = ["pt", "en", "pt e en"] as const;

/** Entra no banco o que tem identificador ou pilar: é o que foi planejado, não a notícia solta. */
export const noBanco = (i: Obj) => !!(i.codigo || i.pilar);

export function proximoCodigo(ideias: Obj[]) {
  const maior = ideias.reduce((m, i) => Math.max(m, Number(/^I-(\d+)$/.exec(i.codigo ?? "")?.[1] ?? 0)), 0);
  return `I-${String(maior + 1).padStart(4, "0")}`;
}

export function ordenarBanco(ideias: Obj[]) {
  const peso = (p: string) => {
    const i = (PRIORIDADES as readonly string[]).indexOf(p);
    return i < 0 ? PRIORIDADES.length : i;
  };
  return [...ideias].sort(
    (a, b) =>
      peso(a.prioridade) - peso(b.prioridade) ||
      String(a.dia_sugerido || "9999").localeCompare(String(b.dia_sugerido || "9999")) ||
      String(a.codigo || "~").localeCompare(String(b.codigo || "~"), "pt", { numeric: true }),
  );
}

const chaveDeTitulo = (t: unknown) =>
  normalizar(String(t ?? ""))
    .replace(/\s+/g, " ")
    .trim();

/**
 * Prepara uma importação de ideias (o banco inicial, na E6). Não grava nada. Rodar de novo com a
 * mesma lista não cria repetidas: vale o identificador e, na falta dele, o título.
 */
export function prepararImportacao(lista: Obj[], existentes: Obj[]) {
  const codigos = new Set(existentes.map((i) => i.codigo).filter(Boolean));
  const titulos = new Set(existentes.map((i) => chaveDeTitulo(i.titulo)).filter(Boolean));
  const novas: Obj[] = [];
  const repetidas: Obj[] = [];
  const invalidas: Obj[] = [];
  for (const i of lista) {
    const titulo = String(i?.titulo ?? "").trim();
    if (!titulo) {
      invalidas.push(i);
      continue;
    }
    const chave = chaveDeTitulo(titulo);
    if ((i.codigo && codigos.has(i.codigo)) || titulos.has(chave)) {
      repetidas.push(i);
      continue;
    }
    const codigo = i.codigo || proximoCodigo([...existentes, ...novas]);
    codigos.add(codigo);
    titulos.add(chave);
    novas.push({ ...i, titulo, codigo, etapa: "ideia", status: "novo", tipo: i.tipo || "mercado" });
  }
  return { novas, repetidas, invalidas };
}

/* ---------- experimentos ---------- */
export const DECISOES = ["manter", "repetir", "ajustar", "abandonar"] as const;
export const INDICADORES = [
  ["impressoes", "Impressões"],
  ["alcance", "Alcance"],
  ["engajamento_impressoes", "Engajamento por impressão"],
  ["engajamento_alcance", "Engajamento por alcance"],
  ["taxa_salvamentos", "Salvamentos por impressão"],
  ["taxa_compartilhamentos", "Compartilhamentos por impressão"],
  ["ctr", "Cliques por impressão"],
  ["seguidores_por_mil", "Seguidores por mil impressões"],
] as const;

export interface Experimento {
  id: string;
  titulo: string;
  hipotese: string;
  justificativa: string;
  inicio: string;
  fim: string;
  variavel: string;
  indicador: string;
  secundarios: string;
  criterio_sucesso: string;
  inclusao: string;
  exclusao: string;
  posts: string[];
  /** `planejado` e `cancelado` são escolhidos; o resto sai das datas e da decisão. */
  situacao: "" | "cancelado";
  resultado: string;
  limitacoes: string;
  decisao: "" | (typeof DECISOES)[number];
  status: "planejado" | "em andamento" | "aguardando avaliação" | "avaliado" | "cancelado" | "sem período";
}

export const ID_DO_ANTIGO = "espontaneas";

const texto = (v: unknown) => String(v ?? "");

function montar(id: string, d: Obj, hoje: string): Experimento {
  const inicio = ehData(d.inicio) ? d.inicio : "";
  const fim = ehData(d.fim) ? d.fim : "";
  const decisao = (DECISOES as readonly string[]).includes(d.decisao) ? d.decisao : "";
  const situacao = d.situacao === "cancelado" ? "cancelado" : "";
  const status =
    situacao ||
    (decisao
      ? "avaliado"
      : !inicio || !fim
        ? "sem período"
        : hoje < inicio
          ? "planejado"
          : hoje <= fim
            ? "em andamento"
            : "aguardando avaliação");
  return {
    id,
    titulo: texto(d.titulo) || "Experimento sem título",
    hipotese: texto(d.hipotese),
    justificativa: texto(d.justificativa),
    inicio,
    fim,
    variavel: texto(d.variavel),
    indicador: texto(d.indicador) || "engajamento_impressoes",
    secundarios: texto(d.secundarios),
    criterio_sucesso: texto(d.criterio_sucesso),
    inclusao: texto(d.inclusao),
    exclusao: texto(d.exclusao),
    posts: Array.isArray(d.posts) ? [...new Set(d.posts.map(String))] : [],
    situacao,
    resultado: texto(d.resultado),
    limitacoes: texto(d.limitacoes),
    decisao,
    status,
  };
}

/**
 * Os experimentos guardados mais o das publicações espontâneas, que já existia em
 * `config/experimento`. O documento antigo não é alterado nem migrado: só é mostrado junto, e o que
 * for completado depois fica no registro novo.
 */
export function lerExperimentos(docs: Obj[], antigo: Obj | null | undefined, hoje: string): Experimento[] {
  const guardados = new Map(docs.map((d) => [d.id, d]));
  if (antigo && ehData(antigo.inicio)) {
    const completo = guardados.get(ID_DO_ANTIGO) ?? {};
    guardados.set(ID_DO_ANTIGO, {
      titulo: "Publicações espontâneas",
      ...completo,
      inicio: antigo.inicio,
      fim: antigo.fim,
    });
  }
  return [...guardados]
    .map(([id, d]) => montar(id, d, hoje))
    .sort((a, b) => (a.inicio || "9999").localeCompare(b.inicio || "9999") || a.id.localeCompare(b.id));
}

export function validarExperimento(d: Obj, hoje: string): string[] {
  const erros: string[] = [];
  if (!texto(d.titulo).trim()) erros.push("Dê um título.");
  if (!texto(d.hipotese).trim()) erros.push("Escreva a hipótese.");
  if (!ehData(d.inicio) || !ehData(d.fim)) erros.push("Informe início e fim.");
  else if (d.fim < d.inicio) erros.push("O fim não pode ser antes do início.");
  else if (d.inicio > hoje && (texto(d.resultado).trim() || d.decisao))
    erros.push("O experimento ainda não começou: não há resultado nem decisão para registrar.");
  return erros;
}

/**
 * As linhas de métricas dos posts associados. Vale o `rascunho_id`; sem ele, o id do post criado no
 * Zernio (`zernio_post_id`, e o `zernio_id` só quando a linha não traz o outro) ou o número do
 * LinkedIn, como na coleta. Na dúvida a linha fica de fora e é contada como conflito.
 */
export function linhasDoExperimento(e: Experimento, rascunhos: Obj[], metricas: Obj[]) {
  const ids = new Set(e.posts);
  const porDono = new Map<string, Obj[]>();
  let conflitos = 0;
  for (const m of metricas) {
    const candidatos = rascunhosDoPost(
      { externo: m.zernio_id ?? "", zernio: m.zernio_post_id ?? "", urn: "", url: m.url ?? "", numeros: digitos(m.url) },
      rascunhos,
    );
    let dono: string = m.rascunho_id ?? "";
    let duvida: boolean;
    if (dono) {
      const r = rascunhos.find((x) => x.id === dono);
      duvida = candidatos.some((x) => x.id !== dono) || !!(r?.zernio_id && m.zernio_post_id && r.zernio_id !== m.zernio_post_id);
    } else {
      duvida = candidatos.length > 1;
      dono = candidatos[0]?.id ?? "";
    }
    if (duvida) {
      if (ids.has(dono) || candidatos.some((x) => ids.has(x.id))) conflitos++;
    } else if (ids.has(dono)) porDono.set(dono, [...(porDono.get(dono) ?? []), m]);
  }
  const linhas: Obj[] = [];
  for (const l of porDono.values()) l.length === 1 ? linhas.push(l[0]!) : (conflitos += l.length);
  return { linhas, conflitos };
}

export function indicadorDe(i: ItemComparado, indicador: string): number | null {
  if (!i.metricas) return null;
  if (indicador === "impressoes" || indicador === "alcance") return i.metricas[indicador];
  return (indicadores(i.metricas) as Obj)[indicador] ?? null;
}

/**
 * Números dos posts associados, todos na mesma idade, com orgânicos e não orgânicos separados.
 * Mediana só com a amostra mínima. Não compara grupos nem diz o que causou o quê.
 */
export function resultadoDoExperimento(
  e: Experimento,
  rascunhos: Obj[],
  metricas: Obj[],
  historicos: Map<string, Historico>,
  corte: Corte,
  agora: Date,
) {
  const { linhas, conflitos } = linhasDoExperimento(e, rascunhos, metricas);
  const { itens } = comparar(linhas, historicos, corte, {}, agora);
  const medidos = itens.filter((i) => indicadorDe(i, e.indicador) !== null);
  const grupo = (ds: string[]) =>
    estatistica(medidos.filter((i) => ds.includes(i.distribuicao)).map((i) => indicadorDe(i, e.indicador)));
  const situacoes: Partial<Record<Situacao, number>> = {};
  for (const i of itens) situacoes[i.situacao] = (situacoes[i.situacao] ?? 0) + 1;
  return {
    associados: e.posts.length,
    publicados: linhas.length,
    conflitos,
    medidos: medidos.length,
    situacoes,
    organico: grupo(["organico"]),
    pago: grupo(["pago"]),
    misto: grupo(["misto"]),
    desconhecido: grupo(["desconhecido"]),
  };
}
