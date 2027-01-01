import { describe, expect, it } from "vitest";
import {
  TTL_TRAVA,
  acumulado,
  anuncio,
  coletarSerie,
  comparar,
  custoPorResultado,
  distribuicao,
  elegiveis,
  fundirHistorico,
  gravarComTrava,
  horasAteFimDeD1,
  indicadores,
  mediana,
  normalizarSerie,
  pertoDaVirada,
  resumoParaAnalise,
  serieVigente,
  situacaoDoMarco,
  vigente,
  type Historico,
  type Publicacao,
  type RefComTrava,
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
    expect(custoPorResultado({ gasto: 20, ads_cliques: 4, ads_origem: "relatório de anúncios" })).toBe(5);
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
    expect(r.limitacoes.join()).toContain("Amostra orgânica insuficiente");
    expect(resumoParaAnalise([...linhas].reverse(), hs, "acumulado", {}, agora)).toEqual(r);
  });
});

/** Documento com trava de mentira: cobre as regras do painel, não prova a concorrência do ambiente real. */
function documento(op: { fromCache?: boolean; falhaAoGravar?: boolean; semTrava?: boolean } = {}) {
  const estado = { dado: undefined as Historico | undefined, dono: "", ate: 0, gravacoes: 0, agora: 0 };
  const ref: RefComTrava = {
    acquire: async ({ holder, ttlMs }) => {
      if (estado.dono && estado.dono !== holder && estado.ate > estado.agora) return { acquired: false };
      Object.assign(estado, { dono: holder, ate: estado.agora + ttlMs });
      return { acquired: true };
    },
    get: async () => ({ exists: !!estado.dado, data: () => estado.dado, metadata: { fromCache: !!op.fromCache } }),
    set: async (x) => {
      if (op.falhaAoGravar) throw { code: "unavailable" };
      estado.gravacoes++;
      estado.dado = x;
    },
  };
  if (op.semTrava) delete ref.acquire;
  return { ref, estado };
}
const fundir = (atual?: Historico) => fundirHistorico(atual, pub, completa, agora);

describe("R01: gravação só sob a trava", () => {
  it("grava, e repetir não muda nada", async () => {
    const d = documento();
    expect(await gravarComTrava(d.ref, "a", fundir, () => 0)).toBe("gravado");
    expect(await gravarComTrava(d.ref, "a", fundir, () => 0)).toBe("sem_mudanca");
    expect(d.estado.gravacoes).toBe(1);
  });
  it("sem acquire, ou com acquire que falha, não grava", async () => {
    const semTrava = documento({ semTrava: true });
    expect(await gravarComTrava(semTrava.ref, "a", fundir)).toBe("trava_indisponivel");
    const quebrada = documento();
    quebrada.ref.acquire = async () => Promise.reject({ code: "unavailable" });
    expect(await gravarComTrava(quebrada.ref, "a", fundir)).toBe("trava_indisponivel");
    expect(semTrava.estado.gravacoes + quebrada.estado.gravacoes).toBe(0);
  });
  it("outra aba com a trava é disputa; depois que vence, grava", async () => {
    const d = documento();
    await d.ref.acquire!({ holder: "b", ttlMs: 1000 });
    expect(await gravarComTrava(d.ref, "a", fundir, () => 0)).toBe("disputa");
    d.estado.agora = 1001;
    expect(await gravarComTrava(d.ref, "a", fundir, () => 0)).toBe("gravado");
  });
  it("demora entre ler e gravar, ou trava perdida, aborta", async () => {
    const lento = documento();
    let t = 0;
    expect(await gravarComTrava(lento.ref, "a", fundir, () => (t += TTL_TRAVA))).toBe("disputa");
    const perdida = documento();
    const r = await gravarComTrava(perdida.ref, "a", (x) => {
      Object.assign(perdida.estado, { dono: "b", ate: TTL_TRAVA });
      return fundir(x);
    });
    expect(r).toBe("disputa");
    expect(lento.estado.gravacoes + perdida.estado.gravacoes).toBe(0);
  });
  it("leitura do cache e falha ao gravar viram erro", async () => {
    await expect(gravarComTrava(documento({ fromCache: true }).ref, "a", fundir)).rejects.toMatchObject({ code: "cache" });
    const falha = documento({ falhaAoGravar: true });
    await expect(gravarComTrava(falha.ref, "a", fundir)).rejects.toMatchObject({ code: "unavailable" });
    expect(falha.estado.dado).toBeUndefined();
  });
});

describe("R02: revisões", () => {
  const parcial = fundirHistorico(undefined, pub, serie(dia("2027-01-05", 100, { likes: undefined })), agora)!;
  const revisado = fundirHistorico(
    parcial,
    pub,
    normalizarSerie({ timeline: [{ date: "2027-01-05", impressions: 100, reach: 90, likes: 7, comments: 2 }] }),
    new Date("2027-02-11T12:00:00Z"),
  )!;
  it("métrica que chega depois recalcula a qualidade e registra API e data, sem tocar no original", () => {
    expect(vigente(revisado, "d1")).toMatchObject({
      qualidade: "completa",
      api: "v1:post-timeline",
      revisado_em: "2027-02-11T12:00:00.000Z",
      original: { qualidade: "parcial", api: "v2:metrics/posts", metricas: { reacoes: null } },
    });
    expect(situacaoDoMarco(pub, revisado, "d1", agora)).toBe("disponivel");
    expect(revisado.snapshots.d1).toEqual(parcial.snapshots.d1);
  });
  it("a série vigente acompanha o indicador e guarda o valor capturado", () => {
    const r = fundirHistorico(parcial, pub, serie(dia("2027-01-05", 130)), agora)!;
    expect(serieVigente(r)[0]).toMatchObject({ dia: "2027-01-05", revisado: true });
    expect(serieVigente(r)[0]!.valores[0]).toBe(vigente(r, "d1")!.metricas.impressoes);
    expect(serieVigente(r)[0]!.original[0]).toBe(100);
    expect(fundirHistorico(r, pub, serie(dia("2027-01-05", 130)), agora)).toBeNull();
  });
  it("post completo é relido uma única vez depois da janela da série", () => {
    const cedo = fundirHistorico(undefined, pub, completa, new Date("2027-02-03T12:00:00Z"))!;
    const fila = (h: Historico, quando: string) => elegiveis([pub], new Map([["p1", h]]), new Date(quando)).agora;
    expect(fila(cedo, "2027-02-05T12:00:00Z")).toEqual([]);
    expect(fila(cedo, "2027-02-10T12:00:00Z")).toHaveLength(1);
    const relido = fundirHistorico(cedo, pub, completa, agora)!;
    expect(fila(relido, "2027-03-20T12:00:00Z")).toEqual([]);
  });
});

describe("R03 a R05: amostra, datas e anúncio", () => {
  const post = (i: number, extra: object = {}) => ({
    id: `q${i}`,
    data: "2027-01-04",
    hora: "12:00",
    categoria: "tech",
    formato: "texto",
    impressoes: 100 + i,
    reacoes: 1,
    comentarios: 0,
    reposts: 0,
    salvamentos: 0,
    impulso: "não impulsionado",
    ...extra,
  });
  const resumo = (linhas: object[]) => resumoParaAnalise(linhas, new Map(), "acumulado", {}, agora);
  it("a amostra mínima vale para os valores de cada indicador", () => {
    const linhas = [0, 1, 2, 3, 4].map((i) => post(i, i === 0 ? { salvamentos: undefined } : {}));
    const g = resumo(linhas).grupos[0]!.por_formato[0]!;
    expect(g.posts_medidos).toBe(5);
    expect(g.impressoes).toEqual({ n: 5, amostra_suficiente: true, mediana: 102 });
    expect(g.engajamento_impressoes).toEqual({ n: 4, amostra_suficiente: false, mediana: null });
  });
  it("só anúncio declarado não vira métrica de anúncio nem desempenho", () => {
    const declarado = post(1, { impulso: "só anúncio", ads_impressoes: 500, ads_cliques: 5, gasto: 10 });
    expect(anuncio(declarado)).toBeNull();
    const r = resumo([declarado]);
    expect(r.grupos).toEqual([]);
    expect(r.anuncios).toMatchObject({ posts_com_anuncio_declarado: 1, com_dados_do_anuncio: 0, sem_dados_suficientes: 1 });
    expect(anuncio({ ...declarado, ads_origem: "relatório de anúncios" })).toMatchObject({ ctr: 0.01, custo_por_clique: 2 });
    expect(anuncio({ ads_origem: "relatório de anúncios", impressoes: 900 })).toBeNull();
  });
  it("marca a virada do dia e não chama D+1 de 24 horas", () => {
    expect([pertoDaVirada("19:59"), pertoDaVirada("20:00"), pertoDaVirada(undefined)]).toEqual([false, true, false]);
    expect([horasAteFimDeD1("12:00"), horasAteFimDeD1("23:00"), horasAteFimDeD1()]).toEqual([33, 22, null]);
    expect(resumo([post(1, { hora: "22:10" })]).perto_da_virada).toEqual([{ data: "2027-01-04", hora: "22:10" }]);
  });
});
