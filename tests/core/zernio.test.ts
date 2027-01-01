import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aplicarMedidas,
  casarPost,
  chavePost,
  planejar,
  rascunhosDoPost,
  possivelRepeticao,
  coletarPaginas,
  comPrazo,
  ehTrocaDeVersao,
  estadoConexao,
  FERRAMENTAS_ZERNIO,
  foiMedido,
  identidade,
  lerSaude,
  medida,
  POR_CALL_TOOL,
  seguidoresParaGravar,
} from "../../src/core";

// tudo aqui é inventado: nenhum id, post ou número de conta de verdade
const POST = "111111111111111111";
const OUTRO = "222222222222222222";
const url = (n: string) => `https://www.linkedin.com/feed/update/urn:li:share:${n}`;
const id = identidade(
  { _id: "externo-1", latePostId: "zernio-1", platformPostUrl: url(POST) },
  { platformPostId: `urn:li:share:${POST}` },
);
const dia = "2027-01-04";
const casar = (metricas: object[], rascunhos: object[] = [], postsNoDia = 1, completa = true) =>
  casarPost(id, dia, metricas as any[], rascunhos as any[], postsNoDia, completa);

describe("identificadores", () => {
  it("guarda cada id com o seu nome", () => {
    expect(id).toMatchObject({ externo: "externo-1", zernio: "zernio-1", urn: `urn:li:share:${POST}` });
    expect(id.numeros).toContain(POST);
  });
  it("rascunho sem id não casa com post sem id do Zernio", () => {
    const semZernio = identidade({ _id: "externo-2" });
    expect(casarPost(semZernio, dia, [], [{ id: "r", zernio_id: "" }], 1).r).toBeUndefined();
  });
});

describe("ligação entre post, rascunho e métrica", () => {
  it("usa o id antes de qualquer palpite", () => {
    const linhas = [
      { id: "a", data: dia },
      { id: "b", zernio_id: "externo-1" },
    ];
    expect(casar(linhas).m?.id).toBe("b");
  });
  it("liga pelo endereço e pelo rascunho do Zernio", () => {
    expect(casar([{ id: "a", url: url(POST) }]).m?.id).toBe("a");
    expect(casar([{ id: "a", rascunho_id: "r1" }], [{ id: "r1", zernio_id: "zernio-1" }])).toMatchObject({
      m: { id: "a" },
      r: { id: "r1" },
    });
  });
  it("não pega a linha de outro post", () => {
    expect(casar([{ id: "a", data: dia, url: url(OUTRO) }]).m).toBeUndefined();
    expect(casar([{ id: "a", data: dia, zernio_id: "externo-9" }]).m).toBeUndefined();
    expect(casar([{ id: "a", data: dia, rascunho_id: "r-outro" }]).m).toBeUndefined();
  });
  it("pela data, só quando há um post e uma linha naquele dia", () => {
    const linha = { id: "a", data: dia };
    expect(casar([linha]).m?.id).toBe("a");
    expect(casar([linha], [], 2).m).toBeUndefined();
    expect(casar([linha, { id: "b", data: dia }]).m).toBeUndefined();
  });
});

describe("números", () => {
  it.each([undefined, null, "", "abc", -1, true])("trata %s como ausente", (v) => expect(medida(v)).toBeNull());
  it("preserva o zero que veio", () => {
    expect(aplicarMedidas({}, { impressions: 10, comments: 0 }).linha).toMatchObject({ impressoes: 10, comentarios: 0 });
  });
  it("não transforma ausência em zero", () => {
    const { linha } = aplicarMedidas({ alcance: "" }, { impressions: 10 });
    expect(linha.alcance).toBe("");
    expect(linha).not.toHaveProperty("comentarios");
  });
  it("zero sem confirmação mantém o número, anota a suspeita e não mexe no original", () => {
    const atual = { reacoes: 4, envios: 2 };
    const { linha } = aplicarMedidas(atual, { likes: 0 });
    expect(linha).toMatchObject({ reacoes: 4, envios: 2, zernio_suspeito: "reacoes" });
    expect(atual).toEqual({ reacoes: 4, envios: 2 });
  });
  it("reaplicar os mesmos números não muda nada", () => {
    const um = aplicarMedidas({}, { impressions: 10, likes: 2 });
    expect(aplicarMedidas(um.linha, { impressions: 10, likes: 2 }).mudou).toBe(false);
  });
  it("zero impressões só conta depois que o Zernio leu o post", () => {
    expect(foiMedido({ impressions: 0 }, "pending")).toBe(false);
    expect(foiMedido({}, "synced")).toBe(false);
    expect(foiMedido({ impressions: 0 }, "synced")).toBe(true);
    expect(foiMedido({ impressions: 3 })).toBe(true);
  });
});

describe("paginação", () => {
  const pagina = (ids: string[], pages?: number) => ({
    posts: ids.map((_id) => ({ _id })),
    accounts: [{ _id: "conta" }],
    ...(pages ? { pagination: { pages } } : {}),
  });
  it("junta as páginas sem repetir post", async () => {
    const r = await coletarPaginas(async (n) => pagina(n === 1 ? ["a", "b"] : ["b", "c"], 2));
    expect(r.posts.map((p) => p._id)).toEqual(["a", "b", "c"]);
    expect(r).toMatchObject({ cortado: false, contas: [{ _id: "conta" }] });
  });
  it("avisa quando corta no limite", async () => {
    expect((await coletarPaginas(async (n) => pagina([`p${n}`], 99), 3)).cortado).toBe(true);
  });
  it("sem total de páginas, segue até vir uma incompleta", async () => {
    const cheia = Array.from({ length: 40 }, (_, i) => `p${i}`);
    const buscar = vi.fn(async (n: number) => pagina(n === 1 ? cheia : ["fim"]));
    expect((await coletarPaginas(buscar)).posts).toHaveLength(41);
    expect(buscar).toHaveBeenCalledTimes(2);
  });
  it("recusa resposta sem lista e repassa o erro", async () => {
    await expect(coletarPaginas(async () => ({}))).rejects.toMatchObject({ code: "formato" });
    await expect(coletarPaginas(async () => Promise.reject({ code: "upstream_error" }))).rejects.toMatchObject({
      code: "upstream_error",
    });
  });
});

describe("seguidores", () => {
  const diaDe = (t: string) => t.slice(0, 10);
  const gravar = (hist: object[], conta: object | undefined, salvo: Record<string, any> = {}) =>
    seguidoresParaGravar(hist as any[], conta as any, (d) => salvo[d], diaDe, dia);
  it("guarda o oficial sem perder o que foi anotado à mão", () => {
    const r = gravar([{ date: dia, followers: 20 }], undefined, { [dia]: { data: dia, total: 22 } });
    expect(r.gravar).toEqual([{ data: dia, total: 20, manual: 22, conferido: dia, fonte: "zernio" }]);
  });
  it("não regrava o mesmo total do Zernio", () => {
    const salvo = { [dia]: { total: 20, fonte: "zernio" } };
    expect(gravar([{ date: dia, followers: 20 }], undefined, salvo).gravar).toEqual([]);
  });
  it("resposta vazia ou inválida não grava nada", () => {
    expect(gravar([{ date: dia }, { date: "ontem", followers: 5 }], { followersCount: "" })).toEqual({ gravar: [], lidos: 0 });
  });
  it("usa o total da conta quando o histórico falha", () => {
    expect(gravar([], { followersCount: 30, followersLastUpdated: `${dia}T10:00:00Z` }).gravar).toHaveLength(1);
  });
});

describe("saúde da conexão", () => {
  const agora = new Date("2027-01-01T12:00:00Z");
  const em = (dias: number) => new Date(agora.getTime() + dias * 864e5).toISOString();
  const estado = (expiresAt: string, valid = true, quando = agora) =>
    estadoConexao(lerSaude({ tokenStatus: { expiresAt, valid } }, quando), agora).estado;
  it("separa os quatro estados", () => {
    expect(estado(em(28))).toBe("saudavel");
    expect(estado(em(14))).toBe("expirando");
    expect(estado(em(-1))).toBe("expirada");
    expect(estado(em(28), false)).toBe("expirada");
    expect(estadoConexao(undefined, agora).estado).toBe("desconhecida");
  });
  it("conferência antiga vira desconhecida, mas o vencimento continua valendo", () => {
    const velha = new Date(em(-10));
    expect(estado(em(28), true, velha)).toBe("desconhecida");
    expect(estado(em(-1), true, velha)).toBe("expirada");
  });
  it("não guarda token, escopo nem id", () => {
    const s = lerSaude({ accountId: "x", permissions: {}, tokenStatus: { accessToken: "segredo", valid: true } }, agora);
    expect(Object.keys(s).sort()).toEqual(["conferido", "expira", "precisaReconectar", "valida"]);
  });
});

describe("prazo e versão", () => {
  afterEach(() => vi.useRealTimers());
  it("desiste de uma leitura que não volta", async () => {
    vi.useFakeTimers();
    const p = expect(comPrazo(new Promise(() => {}), 10)).rejects.toMatchObject({ code: "server_unavailable" });
    await vi.advanceTimersByTimeAsync(11);
    await p;
  });
  it("reconhece ferramenta que deixou de existir", () => {
    expect(ehTrocaDeVersao("Unknown tool: posts_get_post")).toBe(true);
    expect(ehTrocaDeVersao("Post not found")).toBe(false);
  });
  it("toda ferramenta em uso tem correspondente na v2", () => {
    expect(FERRAMENTAS_ZERNIO.every((f) => f.v1 && f.v2)).toBe(true);
    expect(POR_CALL_TOOL).not.toContain("posts_publish_now");
  });
});

describe("R01: zero, ausente e resposta incompleta", () => {
  it.each(["   ", "\n", [], [0], {}, NaN, Infinity, "1e3", "0x10"])("%j nunca vira número", (v) => expect(medida(v)).toBeNull());
  it("aceita número e texto numérico", () => {
    expect([medida(0), medida("0"), medida(" 12 ")]).toEqual([0, 0, 12]);
  });
  it("zero confirmado substitui um valor positivo", () => {
    const { linha, suspeitos } = aplicarMedidas({ reacoes: 4 }, { likes: 0 }, "synced");
    expect(linha.reacoes).toBe(0);
    expect(suspeitos).toEqual([]);
  });
  it("impressões e alcance não voltam a zero, mesmo sincronizado", () => {
    const { linha } = aplicarMedidas({ impressoes: 90, alcance: 50 }, { impressions: 0, reach: 0 }, "synced");
    expect(linha).toMatchObject({ impressoes: 90, alcance: 50, zernio_suspeito: "impressoes, alcance" });
  });
  it("zero de post ainda não sincronizado não é gravado como medida", () => {
    const { linha } = aplicarMedidas({}, { impressions: 5, comments: 0 }, "pending");
    expect(linha).not.toHaveProperty("comentarios");
    expect(linha.zernio_suspeito).toBe("comentarios");
  });
  it("estrutura inválida fica anotada e a anotação some quando a resposta normaliza", () => {
    const um = aplicarMedidas({ reacoes: 4 }, { likes: [] }, "synced");
    expect(um.linha).toMatchObject({ reacoes: 4, zernio_suspeito: "reacoes" });
    expect(aplicarMedidas(um.linha, { likes: 5 }, "synced").linha.zernio_suspeito).toBe("");
  });
});

describe("R02: identidade ausente", () => {
  it.each([{}, { _id: "  " }, { _id: {} }, { _id: null, latePostId: "undefined" }, { platformPostUrl: "https://x" }])(
    "%j não gera chave",
    (p) => {
      expect(chavePost(identidade(p))).toBe("");
      const [plano] = planejar([{ id: identidade(p), dia }], [{ id: "a", data: dia }], [], true);
      expect(plano).toEqual({ chave: "" });
    },
  );
});

describe("R03: conflitos e dois posts no mesmo dia", () => {
  const um = identidade({ _id: "e1", latePostId: "z1", platformPostUrl: url(POST) });
  const dois = identidade({ _id: "e2", latePostId: "z2", platformPostUrl: url(OUTRO) });
  const posts = [
    { id: um, dia },
    { id: dois, dia },
  ];
  const rascunhos = [
    { id: "r1", zernio_id: "z1" },
    { id: "r2", zernio_id: "z2" },
  ];
  it("cada post do dia fica com o seu rascunho e a sua linha, em qualquer ordem", () => {
    const linhas = [
      { id: "a", data: dia, rascunho_id: "r1" },
      { id: "b", data: dia, rascunho_id: "r2" },
    ];
    for (const ordem of [posts, [...posts].reverse()]) {
      const planos = planejar(ordem, linhas, rascunhos, true);
      expect(planos.map((p) => [p.m?.id, p.r?.id]).sort()).toEqual([
        ["a", "r1"],
        ["b", "r2"],
      ]);
    }
  });
  it("linha solta num dia com dois posts não é escolhida, só apontada", () => {
    const solta = [{ id: "a", data: dia }];
    const planos = planejar(posts, solta, [], true);
    expect(planos.map((p) => p.m)).toEqual([undefined, undefined]);
    expect(planos[0]!.chave).not.toBe(planos[1]!.chave);
    expect(possivelRepeticao(dia, solta, planos)).toBe(true);
  });
  it("com a lista cortada, não liga pela data", () => {
    expect(casar([{ id: "a", data: dia }], [], 1, false).m).toBeUndefined();
  });
  it("dois candidatos viram conflito, não o primeiro da lista", () => {
    const r = casar([
      { id: "a", zernio_id: "externo-1" },
      { id: "b", url: url(POST) },
    ]);
    expect(r.m).toBeUndefined();
    expect(r.conflito).toBeTruthy();
    expect(
      casar(
        [],
        [
          { id: "r1", zernio_id: "zernio-1" },
          { id: "r2", url_publicado: url(POST) },
        ],
      ).conflito,
    ).toBeTruthy();
  });
  it("mesmo endereço com outro id do Zernio é conflito", () => {
    expect(casar([{ id: "a", url: url(POST), zernio_id: "outro" }]).conflito).toBeTruthy();
    expect(casar([{ id: "a", url: url(POST), zernio_post_id: "outro" }]).conflito).toBeTruthy();
  });
  it("cada id vale no seu namespace", () => {
    expect(casar([], [{ id: "r", zernio_id: "externo-1" }]).r).toBeUndefined();
    expect(casar([{ id: "a", zernio_post_id: "externo-1" }]).m).toBeUndefined();
  });
  it("dois posts disputando a mesma linha ficam os dois para conferir", () => {
    const repetido = identidade({ _id: "e9", platformPostUrl: url(POST) });
    const planos = planejar([posts[0]!, { id: repetido, dia }], [{ id: "a", url: url(POST) }], [], true);
    expect(planos.every((p) => p.conflito && !p.m)).toBe(true);
  });
  it("não sobrescreve um documento que já ocupa a chave", () => {
    expect(planejar([posts[0]!], [{ id: chavePost(um), zernio_id: "outro" }], [], true)[0]!.conflito).toBeTruthy();
  });
});

describe("R04: origem dos seguidores", () => {
  const gravar = (salvo: object) =>
    seguidoresParaGravar(
      [{ date: dia, followers: 20 }],
      undefined,
      () => salvo,
      (t) => t,
      "2027-01-05",
    ).gravar;
  it("número anotado que o Zernio confirma passa a ter origem, sem perder o anotado nem o dia", () => {
    expect(gravar({ data: dia, total: 20 })).toEqual([
      { data: dia, total: 20, manual: 20, conferido: "2027-01-05", fonte: "zernio" },
    ]);
  });
  it("não regrava o que já é do Zernio", () => {
    expect(gravar({ data: dia, total: 20, fonte: "zernio", manual: 20 })).toEqual([]);
  });
});

describe("R03: chave final de armazenamento", () => {
  const plano = (a: object, b: object) =>
    planejar(
      [
        { id: identidade(a), dia },
        { id: identidade(b), dia },
      ],
      [],
      [],
      true,
    );
  it("normalizações diferentes que dão a mesma chave retêm os dois", () => {
    const planos = plano({ _id: "a/b" }, { _id: "a.b" });
    expect(planos[0]!.chave).toBe(planos[1]!.chave);
    expect(planos.every((p) => p.conflito)).toBe(true);
  });
  it("id do Zernio de um igual ao número do LinkedIn de outro retém os dois", () => {
    expect(plano({ _id: POST }, { _id: "e2", platformPostUrl: url(POST) }).every((p) => p.conflito)).toBe(true);
  });
  it("post novo não toma a chave da linha que outro vai atualizar", () => {
    const planos = planejar(
      [
        { id: identidade({ _id: "e1" }), dia },
        { id: identidade({ _id: "x" }), dia },
      ],
      [{ id: "zx", zernio_id: "e1" }],
      [],
      true,
    );
    expect(planos.every((p) => p.conflito)).toBe(true);
  });
});

describe("R03: URNs do LinkedIn", () => {
  const tipo = (t: string, n: string) => `https://www.linkedin.com/feed/update/urn:li:${t}:${n}`;
  const linha = (extra: object) => casar([{ id: "a", zernio_id: "externo-1", ...extra }]);
  it("share diferente é conflito, mesmo com a linha achada pelo id do Zernio", () => {
    expect(linha({ url: url(OUTRO) }).conflito).toBeTruthy();
    expect(linha({ urn: `urn:li:share:${OUTRO}` }).conflito).toBeTruthy();
    expect(casar([], [{ id: "r", zernio_id: "zernio-1", url_publicado: url(OUTRO) }]).conflito).toBeTruthy();
  });
  it("share e activity com números diferentes podem ser o mesmo post", () => {
    expect(linha({ url: tipo("activity", OUTRO) }).conflito).toBeUndefined();
    expect(linha({ url: `https://www.linkedin.com/posts/x_y-activity-${OUTRO}-abcd` }).m?.id).toBe("a");
  });
  it("lê o endereço escapado e o formato de /posts/", () => {
    expect(linha({ url: `https://www.linkedin.com/feed/update/urn%3Ali%3Ashare%3A${OUTRO}` }).conflito).toBeTruthy();
    expect(linha({ url: `https://www.linkedin.com/posts/x_y-share-${OUTRO}-abcd` }).conflito).toBeTruthy();
  });
  it("o próprio post com dois números do mesmo tipo é conflito", () => {
    const torto = identidade({ _id: "e", platformPostUrl: url(POST) }, { platformPostId: `urn:li:share:${OUTRO}` });
    expect(casarPost(torto, dia, [], [], 1).conflito).toBeTruthy();
  });
  it("num conflito, os rascunhos envolvidos são conhecidos", () => {
    const rs = [{ id: "r1", zernio_id: "zernio-1" }, { id: "r2", url_publicado: url(POST) }, { id: "r3" }];
    expect(rascunhosDoPost(id, rs).map((r) => r.id)).toEqual(["r1", "r2"]);
  });
});
