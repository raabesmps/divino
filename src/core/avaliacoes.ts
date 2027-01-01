/**
 * Inteligência estratégica (E5): avaliações, relatórios, checklist do perfil e recomendações.
 * Tudo é determinístico: ausência é `null`, nunca zero, e nada aqui muda calendário, metas,
 * agendamentos ou investimentos. Quem decide é a pessoa.
 */
import { diasEntre, ehData, somarDias } from "./datas";
import { lerExperimentos, resultadoDoExperimento } from "./editorial";
import {
  AMOSTRA_MINIMA,
  acumulado,
  comparar,
  distribuicao,
  estatistica,
  indicadores,
  type Distribuicao,
  type Historico,
  type ItemComparado,
} from "./historico";
import { lerLeituras, metaDoMes, type Projeto } from "./projeto5k";
import { medida } from "./zernio";

type Obj = Record<string, any>;

/* ---------- períodos ---------- */
export interface ConfigAvaliacoes {
  /** As duas primeiras datas são fixas; depois vale a cadência, em dias. */
  datas: string[];
  cadencia: number;
}
export const CONFIG_AVALIACOES: ConfigAvaliacoes = { datas: ["2027-01-12", "2027-01-26"], cadencia: 14 };

export function lerConfigAvaliacoes(salvo?: Obj | null): ConfigAvaliacoes {
  const datas = Array.isArray(salvo?.datas) ? salvo.datas.filter(ehData).sort() : [];
  const cadencia = Number(salvo?.cadencia);
  return {
    datas: datas.length >= 2 ? datas : [...CONFIG_AVALIACOES.datas],
    cadencia: Number.isInteger(cadencia) && cadencia >= 7 && cadencia <= 92 ? cadencia : CONFIG_AVALIACOES.cadencia,
  };
}

export type TipoDeAvaliacao = "parcial" | "completa" | "quinzenal" | "trimestral";
export interface Periodo {
  id: string;
  tipo: TipoDeAvaliacao | "diario" | "semanal";
  inicio: string;
  fim: string;
}

/** As avaliações quinzenais até a próxima que ainda vai vencer. A completa cobre o ciclo inteiro. */
export function quinzenas(c: ConfigAvaliacoes, inicioDoCiclo: string, hoje: string): Periodo[] {
  const datas = [...c.datas];
  while (datas.at(-1)! < hoje && datas.length < 60) datas.push(somarDias(datas.at(-1)!, c.cadencia));
  const ate = datas.findIndex((d) => d >= hoje);
  // as duas primeiras aparecem sempre, mesmo antes de começarem
  return datas.slice(0, ate < 0 ? datas.length : Math.max(2, ate + 1)).map((fim, i) => ({
    id: "q-" + fim,
    tipo: i === 0 ? "parcial" : i === 1 ? "completa" : "quinzenal",
    inicio: i < 2 ? inicioDoCiclo : somarDias(datas[i - 1]!, 1),
    fim,
  }));
}

export const trimestres = (ano: string): Periodo[] =>
  [
    ["01-01", "03-31"],
    ["04-01", "06-30"],
    ["07-01", "09-30"],
    ["10-01", "12-31"],
  ].map(([a, b], i) => ({ id: `t-${ano}-T${i + 1}`, tipo: "trimestral", inicio: `${ano}-${a}`, fim: `${ano}-${b}` }));

export const periodoDiario = (hoje: string): Periodo => ({ id: "d-" + hoje, tipo: "diario", inicio: hoje, fim: hoje });
export const periodoSemanal = (hoje: string): Periodo => ({
  id: "s-" + hoje,
  tipo: "semanal",
  inicio: somarDias(hoje, -6),
  fim: hoje,
});

/** A versão da curva que valia até o fim do período. */
export const curvaVigente = (p: Projeto, fim: string) => p.versoes.filter((v) => v.de <= fim).at(-1) ?? p.versoes[0]!;

/* ---------- indicadores ---------- */
export interface Dados {
  projeto: Projeto;
  seguidores: Obj[];
  metricas: Obj[];
  rascunhos: Obj[];
  historicos: Map<string, Historico>;
  experimentos: Obj[];
  configExperimento?: Obj | null;
}

const GRUPOS = ["organico", "pago", "misto", "desconhecido"] as const;
export const NOMES_DOS_GRUPOS: Record<Distribuicao, string> = {
  organico: "Orgânico",
  pago: "Pago",
  misto: "Misto",
  desconhecido: "Desconhecido",
};
const SOMAS = [
  ["impressoes", "Impressões"],
  ["alcance", "Alcance"],
  ["reacoes", "Reações"],
  ["comentarios", "Comentários"],
  ["compartilhamentos", "Compartilhamentos"],
  ["salvamentos", "Salvamentos"],
  ["seguidores_atribuidos", "Seguidores atribuídos"],
  ["visitas_perfil", "Visitas ao perfil"],
] as const;
export const NOMES_DAS_SOMAS = Object.fromEntries(SOMAS) as Record<(typeof SOMAS)[number][0], string>;

/** Soma só do que foi observado, sempre com quantos posts tinham o número. */
function somar(valores: (number | null)[]) {
  const vistos = valores.filter((v): v is number => v !== null);
  return { total: vistos.length ? vistos.reduce((a, b) => a + b, 0) : null, observacoes: vistos.length, posts: valores.length };
}

const dimensao = (itens: ItemComparado[], chave: (i: ItemComparado) => string) => {
  const grupos = new Map<string, ItemComparado[]>();
  for (const i of itens) grupos.set(chave(i), [...(grupos.get(chave(i)) ?? []), i]);
  return [...grupos]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([nome, l]) => ({
      nome,
      posts: l.length,
      impressoes: estatistica(l.map((i) => i.metricas?.impressoes ?? null)),
      engajamento: estatistica(l.map((i) => (i.metricas ? indicadores(i.metricas).engajamento_impressoes : null))),
    }));
};

/** Dias de tolerância para uma leitura de seguidores valer como começo ou fechamento do período. */
export const FOLGA_DA_LEITURA = 3;

export function indicadoresDoPeriodo(d: Dados, periodo: Periodo, agora: Date, hoje: string) {
  const { projeto } = d;
  const ate = periodo.fim < hoje ? periodo.fim : hoje;
  const leituras = lerLeituras(d.seguidores, projeto, ate);
  const inicial =
    leituras.filter((l) => l.data <= periodo.inicio && diasEntre(l.data, periodo.inicio) <= FOLGA_DA_LEITURA).at(-1) ??
    leituras.find((l) => l.data >= periodo.inicio && diasEntre(periodo.inicio, l.data) <= FOLGA_DA_LEITURA) ??
    null;
  const final = leituras.filter((l) => l.data >= periodo.inicio && diasEntre(l.data, ate) <= FOLGA_DA_LEITURA).at(-1) ?? null;
  const vao = inicial && final ? diasEntre(inicial.data, final.data) : 0;
  const crescimento = inicial && final && vao > 0 ? final.total - inicial.total : null;
  const restamDias = Math.max(0, diasEntre(ate, projeto.fim));
  const curva = curvaVigente(projeto, periodo.fim);
  const comCurva = { ...projeto, versoes: projeto.versoes.filter((v) => v.versao <= curva.versao) };
  const meta =
    periodo.fim.slice(0, 4) === projeto.inicio.slice(0, 4) ? metaDoMes(comCurva, Number(periodo.fim.slice(5, 7))) : null;

  const linhas = d.metricas.filter((m) => ehData(m.data) && m.data >= periodo.inicio && m.data <= ate);
  const diasCorridos = ate >= periodo.inicio ? diasEntre(periodo.inicio, ate) + 1 : 0;
  const filtro = { de: periodo.inicio, ate };
  const d7 = comparar(d.metricas, d.historicos, "d7", filtro, agora);
  const pilar = new Map(d.rascunhos.map((r) => [r.id, r.pilar]));

  const porGrupo = GRUPOS.map((grupo) => {
    const doGrupo = linhas.filter((l) => distribuicao(l) === grupo);
    const numeros = doGrupo.map(acumulado);
    // quem ainda não tem número entra na contagem: assim o grupo aparece como inconclusivo
    const medidos = d7.itens.filter((i) => i.distribuicao === grupo);
    return {
      grupo,
      publicacoes: doGrupo.length,
      totais: Object.fromEntries(SOMAS.map(([k]) => [k, somar(numeros.map((n) => n[k]))])) as Record<
        (typeof SOMAS)[number][0],
        ReturnType<typeof somar>
      >,
      por_pilar: dimensao(medidos, (i) => pilar.get(i.linha.rascunho_id) || "sem pilar"),
      por_categoria: dimensao(medidos, (i) => i.linha.categoria || "sem informação"),
      por_formato: dimensao(medidos, (i) => i.linha.formato || "sem informação"),
    };
  }).filter((g) => g.publicacoes);

  const cobertura = (["d1", "d7", "d28"] as const).map((marco) => {
    const c = comparar(d.metricas, d.historicos, marco, filtro, agora);
    return { marco, medidos: c.medidos, elegiveis: c.elegiveis, publicacoes: c.itens.length };
  });

  const posts = linhas
    .map((l) => {
      const item = d7.itens.find((i) => i.linha.id === l.id);
      return {
        data: l.data as string,
        titulo: String(l.titulo ?? ""),
        distribuicao: distribuicao(l),
        seguidores_atribuidos: acumulado(l).seguidores_atribuidos,
        impressoes_d7: item?.metricas?.impressoes ?? null,
        engajamento_d7: item?.metricas ? indicadores(item.metricas).engajamento_impressoes : null,
      };
    })
    .sort((a, b) => a.data.localeCompare(b.data));

  const experimentos = lerExperimentos(d.experimentos, d.configExperimento, hoje)
    .filter((e) => e.inicio && e.inicio <= periodo.fim && (e.fim || e.inicio) >= periodo.inicio)
    .map((e) => {
      const r = resultadoDoExperimento(e, d.rascunhos, d.metricas, d.historicos, "d7", agora);
      return {
        id: e.id,
        titulo: e.titulo,
        status: e.status,
        indicador: e.indicador,
        associados: r.associados,
        medidos: r.medidos,
        organico: r.organico,
        pago: r.pago,
        misto: r.misto,
        desconhecido: r.desconhecido,
        amostra_suficiente: r.organico.amostra_suficiente,
        decisao: e.decisao ?? "",
      };
    });

  const investimento = somar(
    linhas.filter((l) => l.ads_origem || distribuicao(l) !== "organico").map((l) => (l.ads_origem ? medida(l.gasto) : null)),
  );

  const meses = [...new Set(leituras.filter((l) => l.data >= periodo.inicio).map((l) => l.data.slice(0, 7)))].map((mes) => {
    const fim = leituras.filter((l) => l.data.startsWith(mes)).at(-1)!;
    const antes = leituras.filter((l) => l.data < mes + "-01").at(-1);
    return { mes, total: fim.total, lido_em: fim.data, crescimento: antes ? fim.total - antes.total : null };
  });

  const ausentes: string[] = SOMAS.filter(([k]) => porGrupo.every((g) => g.totais[k].total === null)).map(([, n]) => n);
  if (!inicial) ausentes.push("Seguidores iniciais");
  if (!final) ausentes.push("Seguidores finais");
  const limitacoes = [
    "Os totais são os números acumulados de cada post até agora, e os posts têm idades diferentes.",
    "Medianas comparam a mesma idade (D+7) e exigem pelo menos cinco valores.",
    "Grupos mistos, pagos ou desconhecidos não são evidência de desempenho orgânico.",
    "Diferença observada não é causa.",
    "Envios não são fornecidos pelo Zernio.",
  ];
  if (periodo.fim > hoje) limitacoes.push("O período ainda não terminou: os números são parciais.");
  if (crescimento === null) limitacoes.push("Sem duas leituras de seguidores no período, o crescimento fica indisponível.");
  if (!porGrupo.find((g) => g.grupo === "organico" && g.publicacoes >= AMOSTRA_MINIMA))
    limitacoes.push("Amostra orgânica insuficiente para comparar.");
  if (porGrupo.some((g) => g.grupo === "desconhecido")) limitacoes.push("Há posts sem confirmação sobre impulsionamento.");
  const d7c = cobertura[1]!;
  if (d7c.medidos < d7c.elegiveis) limitacoes.push(`${d7c.elegiveis - d7c.medidos} post(s) sem número em D+7.`);

  return {
    periodo: { ...periodo },
    calculado_ate: ate,
    curva: { versao: curva.versao, de: curva.de, motivo: curva.motivo },
    seguidores: {
      inicial: inicial && { data: inicial.data, total: inicial.total, origem: inicial.origem },
      final: final && { data: final.data, total: final.total, origem: final.origem },
      crescimento,
      meta,
      diferenca_da_meta: final && meta !== null ? final.total - meta : null,
      ritmo_por_semana: crescimento === null ? null : (crescimento / vao) * 7,
      necessario_por_semana: final && restamDias ? Math.max(0, ((projeto.meta - final.total) / restamDias) * 7) : null,
    },
    publicacoes: linhas.length,
    frequencia_por_semana: diasCorridos >= 7 ? (linhas.length / diasCorridos) * 7 : null,
    grupos: porGrupo,
    posts,
    cobertura,
    experimentos,
    investimento_confirmado: investimento,
    evolucao_mensal: meses,
    ausentes,
    limitacoes,
  };
}
export type Indicadores = ReturnType<typeof indicadoresDoPeriodo>;

/* ---------- avaliações salvas ---------- */
export interface Avaliacao {
  id: string;
  periodo: Periodo;
  /** 1 é a original; revisões de uma finalizada sobem o número e apontam para a anterior. */
  versao: number;
  revisa: string;
  status: "rascunho" | "finalizada";
  indicadores: Indicadores;
  observacoes: string;
  decisoes: string;
  /** Proposta de revisão da estratégia; só vale depois de aprovada à parte. */
  proposta: string;
  criada_em: string;
  atualizada_em: string;
  finalizada_em: string;
}

export const novaAvaliacao = (indicadores: Indicadores, agora: Date): Avaliacao => ({
  id: indicadores.periodo.id,
  periodo: indicadores.periodo,
  versao: 1,
  revisa: "",
  status: "rascunho",
  indicadores,
  observacoes: "",
  decisoes: "",
  proposta: "",
  criada_em: agora.toISOString(),
  atualizada_em: agora.toISOString(),
  finalizada_em: "",
});

type Mudanca = { doc: Avaliacao } | { erro: string };
const TRAVADA = "Avaliação finalizada não muda. Crie uma revisão.";

/** Salva o rascunho, com números novos ou texto. Uma finalizada nunca é sobrescrita. */
export function editarAvaliacao(
  a: Avaliacao,
  mudanca: Partial<Pick<Avaliacao, "indicadores" | "observacoes" | "decisoes" | "proposta">>,
  agora: Date,
): Mudanca {
  if (a.status === "finalizada") return { erro: TRAVADA };
  return { doc: { ...a, ...mudanca, atualizada_em: agora.toISOString() } };
}

export function finalizarAvaliacao(a: Avaliacao, aprovada: boolean, agora: Date): Mudanca {
  if (a.status === "finalizada") return { erro: TRAVADA };
  if (!aprovada) return { erro: "Finalizar exige a sua aprovação." };
  if (a.periodo.fim > a.indicadores.calculado_ate) return { erro: "O período ainda não terminou." };
  return { doc: { ...a, status: "finalizada", finalizada_em: agora.toISOString(), atualizada_em: agora.toISOString() } };
}

export function revisarAvaliacao(a: Avaliacao, todas: Avaliacao[], indicadores: Indicadores, agora: Date): Mudanca {
  if (a.status !== "finalizada") return { erro: "Só uma avaliação finalizada ganha revisão." };
  const doPeriodo = todas.filter((x) => x.periodo.id === a.periodo.id);
  if (doPeriodo.some((x) => x.status === "rascunho")) return { erro: "Já existe uma revisão em rascunho." };
  const versao = Math.max(a.versao, ...doPeriodo.map((x) => x.versao)) + 1;
  return {
    doc: {
      ...novaAvaliacao(indicadores, agora),
      id: `${a.periodo.id}-v${versao}`,
      periodo: a.periodo,
      versao,
      revisa: a.id,
      observacoes: a.observacoes,
      proposta: a.proposta,
    },
  };
}

/* ---------- recomendações e decisões ---------- */
export const SITUACOES_DA_RECOMENDACAO = ["proposta", "aceita", "em andamento", "concluída", "recusada"] as const;
export type SituacaoDaRecomendacao = (typeof SITUACOES_DA_RECOMENDACAO)[number];
const PEDE_DECISAO: SituacaoDaRecomendacao[] = ["aceita", "recusada"];

export function salvarRecomendacao(atual: Obj | null, campos: Obj, agora: Date): { doc: Obj } | { erro: string } {
  const texto = (k: string) => String(campos[k] ?? atual?.[k] ?? "").trim();
  const situacao = (texto("situacao") || "proposta") as SituacaoDaRecomendacao;
  if (!texto("acao")) return { erro: "Escreva a ação sugerida." };
  if (!texto("fundamentacao")) return { erro: "Escreva a fundamentação." };
  if (!SITUACOES_DA_RECOMENDACAO.includes(situacao)) return { erro: "Situação desconhecida." };
  if (PEDE_DECISAO.includes(situacao) && !texto("decisao")) return { erro: "Registre a decisão final." };
  const mudou = !atual || atual.situacao !== situacao || atual.decisao !== texto("decisao");
  return {
    doc: {
      ...atual,
      data: atual?.data || agora.toISOString().slice(0, 10),
      acao: texto("acao"),
      fundamentacao: texto("fundamentacao"),
      indicadores: texto("indicadores"),
      limitacoes: texto("limitacoes"),
      prioridade: texto("prioridade") || "média",
      responsavel: texto("responsavel"),
      situacao,
      decisao: texto("decisao"),
      historico: [
        ...(atual?.historico ?? []),
        ...(mudou ? [{ em: agora.toISOString(), situacao, decisao: texto("decisao") }] : []),
      ],
    },
  };
}

/* ---------- checklist do perfil ---------- */
export const ESTADOS_DO_PERFIL = [
  ["nao_avaliado", "Não avaliado"],
  ["adequado", "Adequado"],
  ["melhorar", "Precisa melhorar"],
  ["execucao", "Em execução"],
  ["concluido", "Concluído"],
  ["nao_aplicavel", "Não aplicável"],
] as const;

const grupo = (nome: string, itens: [string, string][]) => itens.map(([id, titulo]) => ({ id, titulo, grupo: nome }));
export const ITENS_DO_PERFIL = [
  ...grupo("Identidade profissional", [
    ["foto", "Foto"],
    ["banner", "Banner"],
    ["headline", "Headline"],
    ["sobre", "Seção Sobre"],
    ["experiencia", "Experiência profissional"],
    ["competencias", "Competências"],
    ["recomendacoes", "Recomendações"],
    ["certificacoes", "Certificações"],
  ]),
  ...grupo("Descoberta e autoridade", [
    ["palavras_chave", "Palavras-chave de engenharia de software"],
    ["destaques", "Projetos destacados"],
    ["portfolio", "Portfólio AquiFunciona"],
    ["github", "GitHub"],
    ["medium", "Medium"],
    ["devto", "DEV.to"],
    ["artigos", "Artigos técnicos"],
    ["autorais", "Projetos autorais"],
  ]),
  ...grupo("Conversão e networking", [
    ["contato", "Informações de contato"],
    ["links", "Links funcionais"],
    ["posicionamento", "Clareza do posicionamento profissional"],
    ["interacoes", "Interações com pessoas relevantes"],
    ["abordagens", "Abordagens qualificadas"],
    ["oportunidades", "Oportunidades originadas pelo perfil"],
  ]),
];

/** Sem registro, o item é “não avaliado”: nada vem preenchido. */
export function lerPerfil(docs: Obj[]) {
  return ITENS_DO_PERFIL.map((i) => {
    const d = docs.find((x) => x.id === i.id) ?? {};
    return {
      ...i,
      status: (ESTADOS_DO_PERFIL.some(([k]) => k === d.status) ? d.status : "nao_avaliado") as string,
      prioridade: String(d.prioridade ?? ""),
      observacao: String(d.observacao ?? ""),
      ultima_verificacao: String(d.ultima_verificacao ?? ""),
      proxima_revisao: String(d.proxima_revisao ?? ""),
      historico: (d.historico ?? []) as Obj[],
    };
  });
}

export function registrarItem(atual: ReturnType<typeof lerPerfil>[number], campos: Obj, hoje: string) {
  const { id: _id, titulo: _t, grupo: _g, historico, ...antes } = atual;
  const depois = {
    status: ESTADOS_DO_PERFIL.some(([k]) => k === campos.status) ? String(campos.status) : antes.status,
    prioridade: String(campos.prioridade ?? antes.prioridade),
    observacao: String(campos.observacao ?? antes.observacao).trim(),
    proxima_revisao: ehData(campos.proxima_revisao) ? campos.proxima_revisao : "",
    ultima_verificacao: hoje,
  };
  return { ...depois, historico: [...historico, { em: hoje, status: depois.status, observacao: depois.observacao }].slice(-50) };
}

/* ---------- Cadinho ---------- */
/** As respostas numéricas prontas. O modelo interpreta; não recalcula nem inventa. */
export function pacoteDoCadinho(i: Indicadores) {
  const s = i.seguidores;
  const organico = i.grupos.find((g) => g.grupo === "organico");
  const comEvidencia = (l: NonNullable<typeof organico>["por_categoria"]) => l.filter((x) => x.engajamento.amostra_suficiente);
  const melhores = i.posts
    .filter((p) => p.distribuicao === "organico" && p.engajamento_d7 !== null)
    .sort((a, b) => b.engajamento_d7! - a.engajamento_d7!)
    .slice(0, 3);
  const semAmostra = [
    ...(organico?.por_categoria ?? []).filter((x) => !x.engajamento.amostra_suficiente).map((x) => "categoria: " + x.nome),
    ...(organico?.por_formato ?? []).filter((x) => !x.engajamento.amostra_suficiente).map((x) => "formato: " + x.nome),
    ...i.experimentos.filter((e) => !e.amostra_suficiente).map((e) => "experimento: " + e.titulo),
  ];
  return {
    periodo: { inicio: i.periodo.inicio, fim: i.calculado_ate },
    ritmo: {
      seguidores: s.final?.total ?? null,
      lido_em: s.final?.data ?? null,
      observado_por_semana: s.ritmo_por_semana,
      necessario_por_semana: s.necessario_por_semana,
      suficiente:
        s.ritmo_por_semana === null || s.necessario_por_semana === null ? null : s.ritmo_por_semana >= s.necessario_por_semana,
    },
    melhores_posts_comparaveis: melhores,
    categorias_com_evidencia: comEvidencia(organico?.por_categoria ?? []),
    formatos_com_evidencia: comEvidencia(organico?.por_formato ?? []),
    inconclusivo: semAmostra,
    experimentos: i.experimentos,
    ausentes: i.ausentes,
    limitacoes: i.limitacoes,
  };
}

/* ---------- relatórios ---------- */
export const VERSAO_DO_RELATORIO = 1;

/** Só entram os campos listados: nada de token, configuração, texto de post ou backup. */
export function montarRelatorio(
  i: Indicadores,
  extra: { agora: Date; sincronizado_em: string; recomendacoes: Obj[]; avaliacao?: Avaliacao | null },
) {
  const a = extra.avaliacao;
  const recomendacoes = extra.recomendacoes
    .filter((r) => r.data >= i.periodo.inicio && r.data <= i.periodo.fim)
    .map((r) => ({
      data: r.data,
      acao: r.acao,
      fundamentacao: r.fundamentacao,
      indicadores: r.indicadores,
      limitacoes: r.limitacoes,
      prioridade: r.prioridade,
      responsavel: r.responsavel,
      situacao: r.situacao,
      decisao: r.decisao,
    }));
  return {
    identificador: "rel-" + (a?.id ?? i.periodo.id),
    versao_do_formato: VERSAO_DO_RELATORIO,
    revisao_da_avaliacao: a?.versao ?? null,
    situacao_da_avaliacao: a?.status ?? null,
    periodo: i.periodo,
    gerado_em: extra.agora.toISOString(),
    versao_da_curva: i.curva.versao,
    fonte: "Seguidores e posts: Zernio, com registros manuais identificados",
    ultima_sincronizacao: extra.sincronizado_em || null,
    indicadores: {
      seguidores: i.seguidores,
      publicacoes: i.publicacoes,
      frequencia_por_semana: i.frequencia_por_semana,
      por_distribuicao: i.grupos,
      posts: i.posts,
      evolucao_mensal: i.evolucao_mensal,
      investimento_confirmado: i.investimento_confirmado,
    },
    cobertura_historica: i.cobertura,
    metricas_ausentes: i.ausentes,
    limitacoes: i.limitacoes,
    experimentos: i.experimentos,
    recomendacoes,
    decisoes: a?.decisoes ?? "",
    observacoes: a?.observacoes ?? "",
    proposta_de_revisao: a?.proposta ?? "",
  };
}
export type Relatorio = ReturnType<typeof montarRelatorio>;

const num = (v: number | null | undefined, casas = 0) =>
  v === null || v === undefined ? "indisponível" : v.toLocaleString("pt-BR", { maximumFractionDigits: casas });
const taxa = (v: number | null) => (v === null ? "indisponível" : num(v * 100, 2) + "%");
const celula = (t: unknown) => String(t ?? "").replace(/[|\r\n]+/g, " ");

export function relatorioEmMarkdown(r: Relatorio) {
  const { seguidores: s } = r.indicadores;
  const lista = (l: string[]) => (l.length ? l.map((x) => "- " + x).join("\n") : "- nenhum");
  const leitura = (l: { total: number; data: string } | null) => (l ? `${num(l.total)} (${l.data})` : "indisponível");
  const grupos = r.indicadores.por_distribuicao
    .map((g) => {
      const totais = Object.entries(g.totais)
        .map(
          ([k, v]) =>
            `| ${NOMES_DAS_SOMAS[k as keyof typeof NOMES_DAS_SOMAS]} | ${num(v.total)} | ${v.observacoes} de ${v.posts} |`,
        )
        .join("\n");
      const dims = (titulo: string, l: typeof g.por_categoria) =>
        l.length
          ? `\n| ${titulo} (D+7) | Posts | Engajamento mediano |\n|---|---|---|\n${l
              .map(
                (x) =>
                  `| ${celula(x.nome)} | ${x.posts} | ${x.engajamento.amostra_suficiente ? taxa(x.engajamento.mediana) : "amostra insuficiente"} |`,
              )
              .join("\n")}\n`
          : "";
      return `### ${NOMES_DOS_GRUPOS[g.grupo]}: ${g.publicacoes} post(s)\n\n| Métrica | Total observado | Posts com número |\n|---|---|---|\n${totais}\n${dims("Pilar", g.por_pilar)}${dims("Categoria", g.por_categoria)}${dims("Formato", g.por_formato)}`;
    })
    .join("\n");
  return `# Relatório ${r.identificador}

- Período: ${r.periodo.inicio} a ${r.periodo.fim} (${r.periodo.tipo})
- Gerado em: ${r.gerado_em}
- Versão do formato: ${r.versao_do_formato}${r.revisao_da_avaliacao ? `, revisão ${r.revisao_da_avaliacao} (${r.situacao_da_avaliacao})` : ""}
- Versão da curva de metas: ${r.versao_da_curva}
- Fonte: ${r.fonte}
- Última sincronização: ${r.ultima_sincronizacao ?? "indisponível"}

## Seguidores

| Indicador | Valor |
|---|---|
| Inicial | ${leitura(s.inicial)} |
| Final | ${leitura(s.final)} |
| Crescimento líquido | ${num(s.crescimento)} |
| Meta do mês | ${num(s.meta)} |
| Ritmo observado por semana | ${num(s.ritmo_por_semana, 1)} |
| Ritmo necessário por semana | ${num(s.necessario_por_semana, 1)} |

## Publicações

${r.indicadores.publicacoes} publicada(s); frequência por semana: ${num(r.indicadores.frequencia_por_semana, 1)}.

${grupos}
## Cobertura dos snapshots

${lista(r.cobertura_historica.map((c) => `${c.marco.toUpperCase().replace("D", "D+")}: ${c.medidos} medido(s) de ${c.elegiveis} elegível(is)`))}

## Experimentos

${lista(r.experimentos.map((e) => `${celula(e.titulo)}: ${e.status}; ${e.associados} associado(s), ${e.medidos} medido(s); ${e.amostra_suficiente ? "amostra suficiente" : "amostra insuficiente"}`))}

## Investimento publicitário confirmado

${r.indicadores.investimento_confirmado.total === null ? "indisponível" : "R$ " + num(r.indicadores.investimento_confirmado.total, 2)}

## Recomendações

${lista(r.recomendacoes.map((x) => `[${x.situacao}] ${celula(x.acao)}. Fundamentação: ${celula(x.fundamentacao)}${x.decisao ? `. Decisão: ${celula(x.decisao)}` : ""}`))}

## Decisões

${r.decisoes || "Nenhuma decisão registrada."}
${r.observacoes ? `\n## Observações\n\n${r.observacoes}\n` : ""}${r.proposta_de_revisao ? `\n## Proposta de revisão da estratégia\n\n${r.proposta_de_revisao}\n` : ""}
## Métricas ausentes

${lista(r.metricas_ausentes)}

## Limitações

${lista(r.limitacoes)}
`;
}
