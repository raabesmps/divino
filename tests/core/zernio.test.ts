import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aplicarMedidas,
  casarPost,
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
const casar = (metricas: object[], rascunhos: object[] = [], postsNoDia = 1, usadas: string[] = []) =>
  casarPost(id, dia, metricas as any[], rascunhos as any[], new Set(usadas), postsNoDia);

describe("identificadores", () => {
  it("guarda cada id com o seu nome", () => {
    expect(id).toMatchObject({ externo: "externo-1", zernio: "zernio-1", urn: `urn:li:share:${POST}` });
    expect(id.numeros).toContain(POST);
  });
  it("rascunho sem id não casa com post sem id do Zernio", () => {
    const semZernio = identidade({ _id: "externo-2" });
    expect(casarPost(semZernio, dia, [], [{ id: "r", zernio_id: "" }], new Set(), 1).r).toBeUndefined();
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
  it("não repete uma linha já usada na mesma coleta", () => {
    expect(casar([{ id: "a", zernio_id: "externo-1" }], [], 1, ["a"]).m).toBeUndefined();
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
  it("não apaga um número maior com zero e não mexe no original", () => {
    const atual = { reacoes: 4, envios: 2 };
    const { linha, mudou } = aplicarMedidas(atual, { likes: 0 });
    expect(mudou).toBe(false);
    expect(linha).toEqual(atual);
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
    expect(r.gravar).toEqual([{ data: dia, total: 20, manual: 22, fonte: "zernio" }]);
  });
  it("não regrava o mesmo total", () => {
    expect(gravar([{ date: dia, followers: 20 }], undefined, { [dia]: { total: 20 } }).gravar).toEqual([]);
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
