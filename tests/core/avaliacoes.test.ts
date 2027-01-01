import { describe, expect, it } from "vitest";
import {
  CONFIG_AVALIACOES,
  ITENS_DO_PERFIL,
  curvaVigente,
  editarAvaliacao,
  finalizarAvaliacao,
  indicadoresDoPeriodo,
  fechamentoDasEspontaneas,
  lerConfigAvaliacoes,
  lerPerfil,
  metricasDeAnuncio,
  montarRelatorio,
  novaAvaliacao,
  pacoteDoCadinho,
  quinzenas,
  registrarItem,
  relatorioEmMarkdown,
  revisarAvaliacao,
  salvarRecomendacao,
  trimestres,
} from "../../src/core/avaliacoes";
import { PROJETO_INICIAL, revisarMetas } from "../../src/core/projeto5k";

// tudo inventado
const AGORA = new Date("2027-02-01T12:00:00Z");
const HOJE = "2027-02-01";
const post = (i: number, extra: Record<string, unknown> = {}) => ({
  id: "m" + i,
  titulo: "Post " + i,
  data: `2027-01-${String(i + 1).padStart(2, "0")}`,
  categoria: "novidade",
  formato: "texto",
  impressoes: 100,
  reacoes: 5,
  impulso: "não impulsionado",
  ...extra,
});
const dados = {
  projeto: PROJETO_INICIAL,
  seguidores: [
    { data: "2026-12-29", total: 585, fonte: "zernio" },
    { data: "2027-01-12", total: 620, fonte: "zernio" },
  ],
  metricas: [post(1), post(2, { impulso: "só anúncio" }), post(3, { impulso: "impulsionado" }), post(4, { impulso: "" })],
  rascunhos: [],
  historicos: new Map(),
  experimentos: [],
};
const primeira = quinzenas(CONFIG_AVALIACOES, "2026-12-29", HOJE)[0]!;
const ind = indicadoresDoPeriodo(dados, primeira, AGORA, HOJE);

describe("períodos", () => {
  it("segue as datas iniciais e depois a cadência", () => {
    const q = quinzenas(CONFIG_AVALIACOES, "2026-12-29", HOJE);
    expect(q.map((p) => [p.tipo, p.inicio, p.fim])).toEqual([
      ["parcial", "2026-12-29", "2027-01-12"],
      ["completa", "2026-12-29", "2027-01-26"],
      ["quinzenal", "2027-01-27", "2027-02-09"],
    ]);
    expect(lerConfigAvaliacoes({ cadencia: 1, datas: ["x"] })).toEqual(CONFIG_AVALIACOES);
    expect(trimestres("2027")[1]).toMatchObject({ inicio: "2027-04-01", fim: "2027-06-30" });
  });
  it("usa a versão das metas que valia no período", () => {
    const p = revisarMetas(
      PROJETO_INICIAL,
      "2027-04-01",
      PROJETO_INICIAL.versoes[0]!.curva.map((n) => n + 100),
      "revisão",
    );
    expect([curvaVigente(p, "2027-03-31").versao, curvaVigente(p, "2027-06-30").versao]).toEqual([1, 2]);
  });
});

describe("indicadores", () => {
  it("separa os quatro grupos e não soma o que não veio", () => {
    expect(ind.grupos.map((g) => g.grupo)).toEqual(["organico", "pago", "misto", "desconhecido"]);
    expect(ind.grupos[0]!.totais.impressoes).toEqual({ total: 100, observacoes: 1, posts: 1 });
    expect(ind.grupos[0]!.totais.salvamentos.total).toBeNull();
    expect(ind.ausentes).toContain("Salvamentos");
    expect(ind.seguidores).toMatchObject({ crescimento: 35, meta: 800 });
    expect(ind.investimento_confirmado.total).toBeNull();
  });
  it("sem leitura não inventa crescimento", () => {
    const vazio = indicadoresDoPeriodo({ ...dados, seguidores: [] }, primeira, AGORA, HOJE);
    expect(vazio.seguidores).toMatchObject({ inicial: null, final: null, crescimento: null, ritmo_por_semana: null });
    expect(vazio.ausentes).toContain("Seguidores finais");
  });
});

describe("anúncios e data de corte", () => {
  it("post só de anúncio não vira total, e o anúncio usa só os próprios campos", () => {
    const pago = ind.grupos.find((g) => g.grupo === "pago")!;
    expect(pago.totais_agregados_validos).toBe(false);
    expect(pago.totais.impressoes.total).toBeNull();
    expect(ind.posts.find((p) => p.distribuicao === "pago")!.seguidores_atribuidos).toBeNull();
    expect(ind.anuncios).toMatchObject({ posts_com_anuncio_declarado: 2, com_dados_do_anuncio: 0, impressoes: { total: null } });
    const com = metricasDeAnuncio([post(2, { impulso: "só anúncio", ads_origem: "manual", ads_impressoes: 900, gasto: 30 })]);
    expect(com).toMatchObject({ impressoes: { total: 900 }, cliques: { total: null }, investimento_confirmado: { total: 30 } });
  });
  it("marco depois do corte não entra no fechamento", () => {
    const snap = (referencia: string) => ({ referencia, metricas: { impressoes: 50 } });
    const historicos = new Map<string, any>([
      ["m1", { snapshots: { d7: snap("2027-01-20") }, revisoes: [], lido_em: "2027-01-31T00:00:00Z" }],
    ]);
    const r = indicadoresDoPeriodo({ ...dados, historicos, sincronizado_em: "2027-02-01T10:00:00Z" }, primeira, AGORA, HOJE);
    expect(r.cobertura[1]).toMatchObject({ medidos: 0, elegiveis: 4 });
    expect(r.snapshots_apos_o_corte).toBe(1);
    expect(r.posts[0]!.impressoes_d7).toBeNull();
    expect(r.sincronizado_em).toBe("2027-02-01T10:00:00Z");
  });
  it("identifica dado sintético e métrica lida depois do corte", () => {
    const r = indicadoresDoPeriodo(
      { ...dados, metricas: [post(1, { medido_em: "2027-02-01", sintetico: true })] },
      primeira,
      AGORA,
      HOJE,
    );
    const md = relatorioEmMarkdown(montarRelatorio(r, { agora: AGORA, recomendacoes: [] }));
    expect(md).toContain("DADOS SINTÉTICOS");
    expect(md).toContain("Data de corte: 2027-01-12");
    expect(r.limitacoes.join()).toContain("depois da data de corte");
  });
});

describe("fechamento das espontâneas", () => {
  const com = { ...dados, configExperimento: { inicio: "2026-12-29", fim: "2027-01-10" } };
  const em = (hoje: string, insights: any[] = []) =>
    fechamentoDasEspontaneas(com, insights, new Date(hoje + "T12:00:00Z"), hoje)!;
  it("fica pendente do último dia em diante até a avaliação existir", () => {
    expect(em("2027-01-09").situacao).toBe("em_andamento");
    expect(em("2027-01-17").situacao).toBe("pendente");
    expect(em("2027-01-17", [{ id: "avaliacao-experimento" }]).situacao).toBe("concluido");
    expect(em("2027-01-17").posts_so_de_anuncio_fora).toBe(1);
    expect(fechamentoDasEspontaneas(dados, [], AGORA, HOJE)).toBeNull();
  });
});

describe("avaliações salvas", () => {
  it("finaliza só com aprovação, não sobrescreve e versiona a revisão", () => {
    const a = novaAvaliacao(ind, AGORA);
    expect(finalizarAvaliacao(a, false, AGORA)).toHaveProperty("erro");
    const f = finalizarAvaliacao(a, true, AGORA);
    if (!("doc" in f)) throw new Error(f.erro);
    expect(editarAvaliacao(f.doc, { decisoes: "x" }, AGORA)).toHaveProperty("erro");
    const r = revisarAvaliacao(f.doc, [f.doc], ind, AGORA);
    expect(r).toMatchObject({ doc: { id: "q-2027-01-12-v2", versao: 2, revisa: "q-2027-01-12", status: "rascunho" } });
  });
  it("não finaliza período em andamento", () => {
    const aberto = indicadoresDoPeriodo(dados, quinzenas(CONFIG_AVALIACOES, "2026-12-29", HOJE)[2]!, AGORA, HOJE);
    expect(finalizarAvaliacao(novaAvaliacao(aberto, AGORA), true, AGORA)).toHaveProperty("erro");
  });
});

describe("recomendações e perfil", () => {
  it("exige fundamentação e decisão registrada", () => {
    expect(salvarRecomendacao(null, { acao: "testar" }, AGORA)).toHaveProperty("erro");
    const r = salvarRecomendacao(null, { acao: "testar", fundamentacao: "amostra" }, AGORA);
    if (!("doc" in r)) throw new Error(r.erro);
    expect(r.doc).toMatchObject({ situacao: "proposta", data: "2027-02-01" });
    expect(salvarRecomendacao(r.doc, { situacao: "aceita" }, AGORA)).toHaveProperty("erro");
    expect(salvarRecomendacao(r.doc, { situacao: "aceita", decisao: "sim" }, AGORA)).toMatchObject({
      doc: { historico: [{ situacao: "proposta" }, { situacao: "aceita" }] },
    });
  });
  it("começa tudo como não avaliado e guarda o histórico", () => {
    const p = lerPerfil([]);
    expect(p).toHaveLength(ITENS_DO_PERFIL.length);
    expect(p.every((i) => i.status === "nao_avaliado" && !i.ultima_verificacao)).toBe(true);
    expect(registrarItem(p[0]!, { status: "adequado" }, HOJE)).toMatchObject({
      status: "adequado",
      ultima_verificacao: HOJE,
      historico: [{ status: "adequado" }],
    });
  });
});

describe("relatório e Cadinho", () => {
  it("exporta só o que está na lista, em JSON e Markdown", () => {
    const r = montarRelatorio(ind, {
      agora: AGORA,
      recomendacoes: [{ data: "2027-01-05", acao: "a", situacao: "proposta", token: "segredo" }],
    });
    expect(JSON.stringify(r)).not.toContain("segredo");
    expect(r).toMatchObject({ identificador: "rel-q-2027-01-12", versao_da_curva: 1, sincronizacao_dos_indicadores: null });
    const md = relatorioEmMarkdown(r);
    expect(md).toContain("### Misto: 1 post(s)");
    expect(md).toContain("indisponível");
  });
  it("entrega respostas prontas sem concluir o que não dá", () => {
    const p = pacoteDoCadinho(ind);
    expect(p.ritmo.suficiente).toBe(false);
    expect(p.categorias_com_evidencia).toEqual([]);
    expect(p.inconclusivo).toContain("categoria: novidade");
  });
});
