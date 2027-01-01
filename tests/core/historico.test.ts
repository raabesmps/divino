import { describe, expect, it } from "vitest";
import {
  acumulado,
  coletarSerie,
  comparar,
  custoPorResultado,
  distribuicao,
  elegiveis,
  fundirHistorico,
  indicadores,
  mediana,
  normalizarSerie,
  resumoParaAnalise,
  situacaoDoMarco,
  vigente,
  type Historico,
  type Publicacao,
} from "../../src/core/historico";
import { somarDias } from "../../src/core/datas";

const agora = new Date("2027-02-10T12:00:00Z");
const pub: Publicacao = { id: "p1", zernio_id: "z1", data: "2027-01-04", hora: "12:30" };
const dia = (date: string, impressions: number, extra: object = {}) => ({
  date,
  platform: "linkedin",
  syncStatus: "synced",
  metrics: { impressions, reach: impressions - 10, likes: 4, comments: 2, shares: 1, saves: 0, clicks: 0, follows: 1, ...extra },
});
const serie = (...d: ReturnType<typeof dia>[]) => normalizarSerie({ data: d, meta: { stale: false } });
const completa = serie(dia("2027-01-05", 100), dia("2027-01-11", 300), dia("2027-02-01", 500));

describe("série", () => {
  it("lê v2 e v1 no mesmo formato", () => {
    const v1 = normalizarSerie({ timeline: [{ date: "2027-01-05", platform: "linkedin", impressions: 100, reach: 90 }] });
    expect(v1.api).toBe("v1:post-timeline");
    expect(v1.dias["2027-01-05"]!.slice(0, 2)).toEqual([100, 90]);
    expect(serie(dia("2027-01-05", 100)).dias["2027-01-05"]!.slice(0, 2)).toEqual([100, 90]);
  });
  it("métrica ausente fica nula, e outra plataforma ou dia sem sincronizar não entra", () => {
    const s = normalizarSerie({
      data: [
        dia("2027-01-05", 100, { saves: undefined }),
        { ...dia("2027-01-06", 900), platform: "instagram" },
        { ...dia("2027-01-07", 0), syncStatus: "pending" },
      ],
    });
    expect(Object.keys(s.dias)).toEqual(["2027-01-05"]);
    expect(s.dias["2027-01-05"]![6]).toBeNull();
  });
  it("resposta inesperada é erro", () => {
    expect(() => normalizarSerie({})).toThrow();
  });
  it("segue as páginas e recusa série cortada", async () => {
    const paginas = [
      { data: [dia("2027-01-05", 1)], pagination: { hasMore: true, nextCursor: "b" } },
      { data: [dia("2027-01-06", 2)], pagination: { hasMore: false } },
    ];
    const s = await coletarSerie(async (c) => paginas[c ? 1 : 0]!);
    expect(Object.keys(s.dias)).toHaveLength(2);
    await expect(coletarSerie(async () => paginas[0]!, 2)).rejects.toMatchObject({ code: "formato" });
    await expect(coletarSerie(async () => Promise.reject({ code: "upstream_error" }))).rejects.toBeTruthy();
  });
});

describe("snapshots", () => {
  const h = fundirHistorico(undefined, pub, completa, agora)!;
  it("grava D+1, D+7 e D+28 do dia exato, sem somar a série acumulada", () => {
    expect([vigente(h, "d1"), vigente(h, "d7"), vigente(h, "d28")].map((s) => s?.metricas.impressoes)).toEqual([100, 300, 500]);
    expect(h.snapshots.d1).toMatchObject({ referencia: "2027-01-05", api: "v2:metrics/posts", qualidade: "completa" });
    expect(h.snapshots.d1!.metricas.envios).toBeNull();
    expect(h.fontes.zernio_id).toBe("z1");
  });
  it("rodar de novo não muda nada", () => {
    expect(fundirHistorico(h, pub, completa, agora)).toBeNull();
    const amanha = fundirHistorico(h, pub, completa, new Date("2027-02-11T12:00:00Z"))!;
    expect({ ...amanha, lido_em: h.lido_em }).toEqual(h);
  });
  it("correção vira revisão, o original fica e o zero suspeito é ignorado", () => {
    const r = fundirHistorico(h, pub, serie(dia("2027-01-05", 120)), agora)!;
    expect(r.snapshots.d1!.metricas.impressoes).toBe(100);
    expect(vigente(r, "d1")).toMatchObject({ revisado: true, metricas: { impressoes: 120 } });
    expect(fundirHistorico(r, pub, serie(dia("2027-01-05", 120)), agora)).toBeNull();
    expect(fundirHistorico(r, pub, serie(dia("2027-01-05", 0)), agora)).toBeNull();
    expect(r.serie["2027-01-05"]![0]).toBe(100);
  });
  it("duas coletas concorrentes, uma após a outra sob a trava, não criam conflito", () => {
    const a = fundirHistorico(undefined, pub, serie(dia("2027-01-05", 100)), agora)!;
    const b = fundirHistorico(a, pub, completa, agora)!;
    expect(b.snapshots.d1).toEqual(a.snapshots.d1);
    expect(b.revisoes).toEqual([]);
  });
  it("dia ausente não é preenchido com o vizinho nem com a leitura atual", () => {
    const s = fundirHistorico(undefined, pub, serie(dia("2027-01-06", 200), dia("2027-02-09", 900)), agora)!;
    expect(s.snapshots).toEqual({});
    expect(situacaoDoMarco(pub, s, "d1", agora)).toBe("sem_cobertura");
  });
  it("o dia de hoje não consolida e a fonte atrasada também não", () => {
    const hoje = new Date("2027-01-05T23:00:00Z");
    expect(fundirHistorico(undefined, pub, serie(dia("2027-01-05", 100)), hoje)!.snapshots).toEqual({});
    const atrasada = { ...completa, atrasada: true };
    expect(fundirHistorico(undefined, pub, atrasada, agora)).toBeNull();
  });
  it("post perto da meia-noite usa o dia local e marca a fronteira", () => {
    const noite = fundirHistorico(undefined, { ...pub, hora: "23:50" }, completa, agora)!;
    expect(noite.snapshots.d1).toMatchObject({ referencia: "2027-01-05", fronteira: true });
  });
  it("dois posts no mesmo dia têm históricos separados e id trocado é recusado", () => {
    const outro = fundirHistorico(undefined, { ...pub, id: "p2", zernio_id: "z2" }, completa, agora)!;
    expect(outro.post_id).toBe("p2");
    expect(() => fundirHistorico(h, { ...pub, zernio_id: "z2" }, completa, agora)).toThrow(/outro post/);
  });
  it("métrica essencial ausente marca o snapshot como parcial", () => {
    const p = fundirHistorico(undefined, pub, serie(dia("2027-01-05", 100, { likes: undefined })), agora)!;
    expect(situacaoDoMarco(pub, p, "d1", agora)).toBe("parcial");
  });
  it("distingue pendente, a coletar, erro e sem cobertura", () => {
    const cedo = new Date("2027-01-05T10:00:00Z");
    expect(situacaoDoMarco(pub, undefined, "d1", cedo)).toBe("pendente");
    expect(situacaoDoMarco(pub, undefined, "d1", agora)).toBe("a_coletar");
    expect(situacaoDoMarco(pub, undefined, "d1", agora, { n: 1, em: "", erro: "x" })).toBe("erro");
    const tarde = fundirHistorico(undefined, pub, serie(dia("2027-01-20", 900)), agora)!;
    expect(situacaoDoMarco(pub, tarde, "d1", agora)).toBe("sem_cobertura");
  });
});

describe("fila de coleta", () => {
  const pubs = Array.from({ length: 4 }, (_, i) => ({ ...pub, id: `p${i}`, zernio_id: `z${i}` }));
  it("respeita o limite e continua na próxima sincronização", () => {
    const r = elegiveis(pubs, new Map(), agora, 3);
    expect([r.agora.length, r.restantes]).toEqual([3, 1]);
  });
  it("quem falha vai para o fim, e post sem id do Zernio ou recém-publicado fica fora", () => {
    const r = elegiveis(pubs, new Map(), agora, 10, { p0: { n: 2, em: "", erro: "x" } });
    expect(r.agora.at(-1)!.id).toBe("p0");
    const novo = { ...pub, data: "2027-02-10" };
    expect(elegiveis([novo, { ...pub, zernio_id: "" }], new Map(), agora).agora).toEqual([]);
  });
  it("depois de dias sem abrir o painel, busca o que venceu; completo não volta", () => {
    const cheio = fundirHistorico(undefined, pub, completa, agora)!;
    expect(elegiveis([pub], new Map([["p1", cheio]]), new Date("2027-03-01T12:00:00Z")).agora).toEqual([]);
    const so1 = fundirHistorico(undefined, pub, serie(dia("2027-01-05", 100)), new Date("2027-01-06T12:00:00Z"))!;
    expect(elegiveis([pub], new Map([["p1", so1]]), new Date("2027-01-13T12:00:00Z")).agora).toHaveLength(1);
  });
  it("desiste de marco que a série não trouxe depois do prazo", () => {
    const vazio = fundirHistorico(undefined, pub, serie(dia("2027-01-20", 1)), agora)!;
    const depois = new Date(`${somarDias("2027-02-01", 30)}T12:00:00Z`);
    expect(elegiveis([pub], new Map([["p1", vazio]]), depois).agora).toEqual([]);
  });
});

describe("distribuição e indicadores", () => {
  it("só é orgânico com confirmação", () => {
    expect(distribuicao({})).toBe("desconhecido");
    expect(distribuicao({ patrocinado: "não" })).toBe("desconhecido");
    expect(distribuicao({ impulso: "não impulsionado" })).toBe("organico");
    expect(distribuicao({ patrocinado: "sim", impulso: "não impulsionado" })).toBe("misto");
    expect(distribuicao({ impulso: "só anúncio" })).toBe("pago");
  });
  it("denominador zero ou ausente é indisponível, não zero", () => {
    const m = acumulado({ impressoes: 0, reacoes: 1, comentarios: 0, reposts: 0, salvamentos: 0 });
    expect(indicadores(m)).toMatchObject({ interacoes: 1, engajamento_impressoes: null, engajamento_alcance: null });
    expect(indicadores(acumulado({ impressoes: 10 })).interacoes).toBeNull();
    expect(custoPorResultado({ gasto: 20 })).toBeNull();
    expect(custoPorResultado({ gasto: 20, ads_cliques: 4 })).toBe(5);
  });
  it("calcula as taxas sobre o denominador certo", () => {
    const m = acumulado({
      impressoes: 1000,
      alcance: 500,
      reacoes: 8,
      comentarios: 1,
      reposts: 1,
      salvamentos: 0,
      seguidores_novos: 2,
    });
    expect(indicadores(m)).toMatchObject({ engajamento_impressoes: 0.01, engajamento_alcance: 0.02, seguidores_por_mil: 2 });
  });
  it("mediana ignora o que não existe", () => {
    expect(mediana([3, null, 1, 2])).toBe(2);
    expect(mediana([null])).toBeNull();
  });
});

describe("comparação", () => {
  const linhas = [
    {
      id: "p1",
      zernio_id: "z1",
      data: "2027-01-04",
      categoria: "tech",
      formato: "texto",
      impressoes: 900,
      impulso: "não impulsionado",
    },
    { id: "p2", zernio_id: "z2", data: "2027-01-05", categoria: "tech", formato: "imagem", impressoes: 100, patrocinado: "sim" },
    { id: "p3", zernio_id: "z3", data: "2027-02-10", categoria: "tech", formato: "texto", impressoes: 5 },
  ];
  const hs = new Map<string, Historico>([["p1", fundirHistorico(undefined, pub, completa, agora)!]]);
  it("compara na mesma idade e conta elegíveis e medidos", () => {
    const c = comparar(linhas, hs, "d7", {}, agora);
    expect([c.elegiveis, c.medidos]).toEqual([2, 1]);
    expect(c.itens[0]!.metricas!.impressoes).toBe(300);
    expect(comparar(linhas, hs, "acumulado", { formato: "texto" }, agora).medidos).toBe(2);
    expect(comparar(linhas, hs, "acumulado", { de: "2027-01-05", distribuicao: "misto" }, agora).itens).toHaveLength(1);
  });
  it("a saída para análise separa orgânico de misto e é determinística", () => {
    const r = resumoParaAnalise(linhas, hs, "acumulado", {}, agora);
    expect(r.grupos.map((g) => g.distribuicao)).toEqual(["organico", "misto", "desconhecido"]);
    expect(r.limitacoes.join()).toContain("Amostra insuficiente");
    expect(resumoParaAnalise([...linhas].reverse(), hs, "acumulado", {}, agora)).toEqual(r);
  });
});
