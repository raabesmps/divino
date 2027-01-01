import { describe, expect, it } from "vitest";
import {
  CONFIG_EDITORIAL,
  ID_DO_ANTIGO,
  assinaturaDaAprovacao,
  checklist,
  etapaDaIdeia,
  etapaDaPauta,
  filtrarItens,
  itensDoCalendario,
  lerAgendados,
  linhasDoExperimento,
  semPostNoPainel,
  lerConfigEditorial,
  lerExperimentos,
  mudarEtapa,
  ordenarBanco,
  prepararImportacao,
  proximoCodigo,
  resultadoDoExperimento,
  resumoAnual,
  revisarPlano,
  validarExperimento,
} from "../../src/core/editorial";
import { PROJETO_INICIAL } from "../../src/core/projeto5k";

// tudo inventado
const AGORA = new Date("2027-02-01T12:00:00Z");
const pauta = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  titulo: `Post ${id}`,
  linkedin: "Texto de exemplo",
  categoria: "novidade",
  status: "rascunho",
  ...extra,
});
const ok = (m: ReturnType<typeof mudarEtapa>) => {
  if ("erro" in m) throw new Error(m.erro);
  return m.patch;
};
const erro = (m: ReturnType<typeof mudarEtapa>) => ("erro" in m ? m.erro : "");

describe("ciclo editorial", () => {
  it("deriva a etapa sem trocar os estados que já existiam", () => {
    expect(etapaDaPauta(pauta("a"))).toBe("producao");
    expect(etapaDaPauta(pauta("a", { etapa: "visual" }))).toBe("visual");
    expect(etapaDaPauta(pauta("a", { status: "aprovado", etapa: "visual" }))).toBe("aprovada");
    expect(etapaDaPauta(pauta("a", { status: "agendado" }))).toBe("agendada");
    expect(etapaDaPauta(pauta("a", { status: "publicado", adiado: { motivo: "x" } }))).toBe("publicada");
    expect(etapaDaPauta(pauta("a", { status: "descartado" }))).toBe("cancelada");
  });

  it("nunca aprova, agenda ou publica por conta própria", () => {
    for (const para of ["aprovada", "agendada", "publicada"] as const)
      for (const atual of ["producao", "aprovacao", "ideia"] as const)
        expect(erro(mudarEtapa(pauta("a"), "pauta", atual, { para, agora: AGORA }))).toContain("botões");
    for (const para of ["aprovacao", "cancelada", "adiada"] as const) {
      expect(erro(mudarEtapa(pauta("a"), "pauta", "agendada", { para, motivo: "m", agora: AGORA }))).toContain("agendamento");
      expect(erro(mudarEtapa(pauta("a"), "pauta", "publicada", { para, motivo: "m", agora: AGORA }))).toContain("publicado");
    }
  });

  it("avança antes da aprovação e guarda o histórico", () => {
    const p = ok(mudarEtapa(pauta("a"), "pauta", "producao", { para: "revisao", agora: AGORA }));
    expect(p.etapa).toBe("revisao");
    expect(p).not.toHaveProperty("status");
    expect(p.historico_editorial).toEqual([{ em: AGORA.toISOString(), de: "producao", para: "revisao" }]);
  });

  it("exige motivo para adiar e cancelar, e reativa", () => {
    expect(erro(mudarEtapa(pauta("a"), "pauta", "producao", { para: "cancelada", agora: AGORA }))).toContain("motivo");
    const adiada = ok(
      mudarEtapa(pauta("a", { status: "aprovado", dia_sugerido: "2027-01-31" }), "pauta", "aprovada", {
        para: "adiada",
        motivo: "sem capa",
        data: "2027-02-08",
        agora: AGORA,
      }),
    );
    expect(adiada).toMatchObject({ dia_sugerido: "2027-02-08", adiado: { motivo: "sem capa", de: "2027-01-31" } });
    expect(adiada).not.toHaveProperty("status"); // a aprovação não se perde: o conteúdo não mudou
    const cancelada = ok(mudarEtapa(pauta("a"), "pauta", "producao", { para: "cancelada", motivo: "repetida", agora: AGORA }));
    expect(cancelada.status).toBe("descartado");
    expect(
      ok(mudarEtapa({ ...pauta("a"), ...cancelada }, "pauta", "cancelada", { para: "reativar", agora: AGORA })),
    ).toMatchObject({
      status: "rascunho",
      cancelamento: null,
    });
  });

  it("não duplica a ideia que virou rascunho", () => {
    const ideia = { id: "i1", titulo: "Ideia", dia_sugerido: "2027-01-05" };
    const r = pauta("r1", { origem: "ideias/i1", status: "aprovado", dia_sugerido: "2027-01-05" });
    expect(etapaDaIdeia(ideia, [])).toBe("ideia");
    expect(etapaDaIdeia(ideia, [r])).toBe("aprovada");
    const itens = itensDoCalendario({ rascunhos: [r], ideias: [{ ...ideia, _c: "ideias" }], experimentos: [] });
    expect(itens.map((i) => i.id)).toEqual(["r1"]);
    expect(erro(mudarEtapa(ideia, "ideia", "ideia", { para: "producao", agora: AGORA }))).toContain("Virar rascunho");
  });

  it("mudança material depois da aprovação muda a assinatura", () => {
    const base = { status: "aprovado", linkedin: "a", medium: "m" };
    expect(assinaturaDaAprovacao({ ...base, medium: "outro" })).not.toBe(assinaturaDaAprovacao(base));
    expect(assinaturaDaAprovacao({ ...base, titulo: "só o nome interno" })).toBe(assinaturaDaAprovacao(base));
    // agendado: só o que foi para a fila do LinkedIn
    const ag = { ...base, status: "agendado" };
    expect(assinaturaDaAprovacao({ ...ag, medium: "outro" })).toBe(assinaturaDaAprovacao(ag));
    expect(assinaturaDaAprovacao({ ...ag, primeiro_comentario: "link" })).not.toBe(assinaturaDaAprovacao(ag));
  });
});

describe("materiais", () => {
  it("mostra o que falta e não dá por completa uma entrega com pendência", () => {
    const c = checklist(pauta("a", { categoria: "artigo", devto: "", materiais: { capa: "ok" } }));
    expect(c.completa).toBe(false);
    expect(c.faltam.map((f) => f.id)).toEqual([
      "versao_en",
      "alt",
      "visual_interno",
      "fontes",
      "revisao_tecnica",
      "revisao_editorial",
    ]);
  });
  it("não aceita marcação manual para o que dá para conferir no texto", () => {
    const c = checklist(pauta("a", { linkedin: "Falta [inserir o número]", materiais: { versao_pt: "ok" } }));
    expect(c.itens.find((i) => i.id === "versao_pt")!.situacao).toBe("falta");
  });
  it("“não se aplica” libera o item obrigatório com justificativa", () => {
    const c = checklist(
      pauta("a", {
        categoria: "projeto",
        primeiro_comentario: "",
        materiais: { capa: "na", primeiro_comentario: "na", revisao_editorial: "ok" },
        excecoes: { capa: "post só de texto", primeiro_comentario: "sem link" },
      }),
    );
    expect(c.completa).toBe(true);
  });
});

describe("calendário", () => {
  const rascunhos = [
    pauta("a", { dia_sugerido: "2027-01-04", hora_planejada: "08:30", pilar: "IA e agentes" }),
    pauta("b", { status: "agendado", zernio_id: "z1", agendar_data: "2027-01-04", agendar_hora: "12:30" }),
    pauta("c", { status: "agendado", dia_sugerido: "2026-12-31" }),
    pauta("d", { status: "publicado", publicado_em: "2027-02-01" }),
    pauta("e", { status: "descartado", dia_sugerido: "2027-01-04" }),
    pauta("sem-data"),
  ];
  const experimentos = lerExperimentos([], { inicio: "2026-12-14", fim: "2027-01-10" }, "2027-01-01");
  const itens = itensDoCalendario({ rascunhos, ideias: [], experimentos, projeto: PROJETO_INICIAL });

  it("aceita duas publicações no mesmo dia, em ordem de horário", () => {
    const dia = itens.filter((i) => i.data === "2027-01-04" && i.natureza === "pauta");
    expect(dia.map((i) => [i.id, i.hora])).toEqual(
      [
        ["e", ""],
        ["a", "08:30"],
        ["b", "12:30"],
      ].sort((x, y) => (x[1] || "99").localeCompare(y[1] || "99")),
    );
  });
  it("separa planejamento de agendamento real", () => {
    const por = Object.fromEntries(itens.map((i) => [i.id, i.real]));
    expect([por.a, por.b, por.c, por.d]).toEqual(["", "zernio", "fora", "publicado"]);
  });
  it("vira o mês e o ano sem perder nada", () => {
    const ano = resumoAnual(itens, 2027);
    expect(ano).toHaveLength(12);
    expect(ano.map((m) => m.dias.length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect([ano[0]!.total, ano[0]!.agendadas, ano[1]!.publicadas]).toEqual([2, 1, 1]);
    expect(resumoAnual(itens, 2026)[11]!.total).toBe(1);
  });
  it("mostra avaliação de experimento e os 12 marcos do projeto", () => {
    expect(itens.find((i) => i.id === `${ID_DO_ANTIGO}#fim`)).toMatchObject({ data: "2027-01-10", natureza: "experimento" });
    const metas = itens.filter((i) => i.natureza === "marco");
    expect(metas).toHaveLength(12);
    expect(metas.at(-1)).toMatchObject({ data: "2027-12-31" });
  });
  it("filtra por etapa e pilar sem esconder os marcos", () => {
    const f = filtrarItens(itens, { pilar: "IA e agentes" });
    expect(f.filter((i) => i.natureza === "pauta").map((i) => i.id)).toEqual(["a"]);
    expect(f.some((i) => i.natureza === "marco")).toBe(true);
    expect(filtrarItens(itens, { etapa: "agendada" }).filter((i) => i.natureza === "pauta")).toHaveLength(2);
  });
});

describe("configuração", () => {
  it("usa o padrão sem nada salvo e preserva o histórico do plano", () => {
    expect(lerConfigEditorial(null)).toEqual(CONFIG_EDITORIAL);
    expect(lerConfigEditorial({ semana: [{ dia: 0, hora: "25:00" }] }).semana[0]!.hora).toBe("");
    const novo = revisarPlano(null, "2027-03", "Outro tema", AGORA);
    expect(lerConfigEditorial(novo).plano[2]!.tema).toBe("Outro tema");
    expect(novo.plano_historico).toEqual([
      { em: AGORA.toISOString(), mes: "2027-03", de: "Estilos de abertura", para: "Outro tema" },
    ]);
  });
});

describe("banco de ideias", () => {
  it("gera identificador estável e ordena por prioridade", () => {
    expect(proximoCodigo([{ codigo: "I-0009" }, { codigo: "P001" }])).toBe("I-0010");
    expect(ordenarBanco([{ codigo: "I-0002" }, { codigo: "I-0003", prioridade: "alta" }]).map((i) => i.codigo)).toEqual([
      "I-0003",
      "I-0002",
    ]);
  });
  it("importar de novo não duplica", () => {
    const lista = [{ codigo: "P001", titulo: "Primeira" }, { titulo: "Segunda" }, { titulo: " segunda " }, { titulo: "" }];
    const um = prepararImportacao(lista, []);
    expect(um.novas.map((i) => i.codigo)).toEqual(["P001", "I-0001"]);
    expect([um.repetidas.length, um.invalidas.length]).toEqual([1, 1]);
    const dois = prepararImportacao(lista, um.novas);
    expect(dois.novas).toEqual([]);
    expect(dois.repetidas).toHaveLength(3);
  });
});

describe("experimentos", () => {
  const antigo = { inicio: "2026-12-14", fim: "2027-01-10", checkins: [] };
  it("preserva o experimento antigo sem inventar resultado", () => {
    const [e] = lerExperimentos([], antigo, "2027-01-01");
    expect(e).toMatchObject({ id: ID_DO_ANTIGO, status: "em andamento", resultado: "", decisao: "" });
    expect(lerExperimentos([], antigo, "2027-01-11")[0]!.status).toBe("aguardando avaliação");
    const completado = lerExperimentos([{ id: ID_DO_ANTIGO, hipotese: "h", inicio: "2030-01-01" }], antigo, "2027-01-01");
    expect(completado).toHaveLength(1);
    expect(completado[0]).toMatchObject({ hipotese: "h", inicio: "2026-12-14" });
  });
  it("aceita experimentos simultâneos, inclusive com o mesmo post", () => {
    const docs = ["x", "y"].map((id) => ({ id, titulo: id, inicio: "2027-01-01", fim: "2027-01-31", posts: ["a", "a"] }));
    const l = lerExperimentos(docs, antigo, "2027-01-05");
    expect(l.map((e) => e.status)).toEqual(["em andamento", "em andamento", "em andamento"]);
    const itens = itensDoCalendario({ rascunhos: [pauta("a", { dia_sugerido: "2027-01-04" })], ideias: [], experimentos: l });
    expect(itens.find((i) => i.id === "a")!.experimentos).toEqual(["x", "y"]);
  });
  it("não aceita resultado antes de começar", () => {
    const d = { titulo: "t", hipotese: "h", inicio: "2027-03-01", fim: "2027-03-31", resultado: "deu certo" };
    expect(validarExperimento(d, "2027-01-01")).toHaveLength(1);
    expect(validarExperimento({ ...d, resultado: "" }, "2027-01-01")).toEqual([]);
    expect(
      validarExperimento({ titulo: "t", hipotese: "h", inicio: "2027-02-02", fim: "2027-02-01" }, "2027-01-01"),
    ).toHaveLength(1);
  });

  const posts: Record<string, any>[] = Array.from({ length: 7 }, (_, i) =>
    pauta(`r${i}`, { zernio_id: `z${i}`, status: "publicado" }),
  );
  const [e] = lerExperimentos([{ id: "x", indicador: "impressoes", posts: posts.map((p) => p.id) }], null, "2027-02-01");
  const linhas = posts.map((p, i) => ({
    id: `m${i}`,
    zernio_id: p.zernio_id,
    data: "2027-01-05",
    impressoes: 100 + i,
    impulso: i === 6 ? "impulsionado" : "não impulsionado",
  }));
  const historico = (i: number) => ({
    versao: 1,
    post_id: `m${i}`,
    fontes: { zernio_id: `z${i}` },
    publicado_em: "2027-01-05",
    serie: {},
    snapshots: { d7: { tipo: "d7", dia: "2027-01-12", metricas: { impressoes: 100 + i }, coletado_em: "" } },
    revisoes: [],
  });
  const hist = (n: number) => new Map(Array.from({ length: n }, (_, i) => [`m${i}`, historico(i) as never]));

  it("sem métricas, diz que não há número em vez de zero", () => {
    const r = resultadoDoExperimento(e!, posts, [], new Map(), "d7", AGORA);
    expect(r).toMatchObject({ associados: 7, publicados: 0, medidos: 0 });
    expect(r.organico).toEqual({ n: 0, amostra_suficiente: false, mediana: null });
  });
  it("compara na mesma idade, separa impulsionados e respeita a amostra mínima", () => {
    const pouco = resultadoDoExperimento(e!, posts, linhas, hist(4), "d7", AGORA);
    expect(pouco.organico).toEqual({ n: 4, amostra_suficiente: false, mediana: null });
    const basta = resultadoDoExperimento(e!, posts, linhas, hist(7), "d7", AGORA);
    expect(basta.organico).toEqual({ n: 6, amostra_suficiente: true, mediana: 102.5 });
    expect([basta.pago.n, basta.misto.n, basta.desconhecido.n]).toEqual([0, 1, 0]);
  });
});

describe("compatibilidade e volta atrás", () => {
  it("lê pauta importada antes da E4 sem exigir campo novo", () => {
    const muse = pauta("muse-1", {
      muse_id: "x/1",
      muse_arquivo: "exemplo.md",
      origem: "topicos/muse-exemplo",
      dia_sugerido: "2027-01-04",
    });
    const ideia = { id: "muse-exemplo", _c: "topicos", titulo: "Tema", dia_sugerido: "2027-01-04" };
    expect(etapaDaPauta(muse)).toBe("producao");
    const itens = itensDoCalendario({ rascunhos: [muse], ideias: [ideia], experimentos: [] });
    expect(itens.map((i) => i.id)).toEqual(["muse-1"]); // uma vez só: a ideia não aparece de novo
    expect(prepararImportacao([{ titulo: "Tema" }], [ideia]).novas).toEqual([]);
  });

  it("só grava estados que o painel anterior já conhecia", () => {
    const antigos = ["rascunho", "aprovado", "agendado", "publicado", "descartado"];
    for (const para of ["producao", "revisao", "visual", "aprovacao", "adiada", "cancelada"] as const) {
      const p = ok(mudarEtapa(pauta("a"), "pauta", "producao", { para, motivo: "m", agora: AGORA }));
      expect(antigos).toContain({ ...pauta("a"), ...p }.status);
    }
  });
});

describe("identidade das métricas dos experimentos", () => {
  const exp = { id: "e", posts: ["a", "b"] } as unknown as Parameters<typeof linhasDoExperimento>[0];
  const a = pauta("a", { zernio_id: "criado-a" });
  const b = pauta("b", { zernio_id: "criado-b" });
  const ids = (m: Record<string, unknown>[]) => linhasDoExperimento(exp, [a, b], m).linhas.map((l) => l.id);
  it("liga pelo id do post criado, e não pelo id do analytics", () => {
    expect(ids([{ id: "1", zernio_id: "analytics-1", zernio_post_id: "criado-a" }])).toEqual(["1"]);
    expect(ids([{ id: "2", zernio_id: "criado-a", zernio_post_id: "outro" }])).toEqual([]);
    expect(ids([{ id: "3", zernio_id: "criado-b" }])).toEqual(["3"]);
  });
  it("deixa de fora e conta o que se contradiz ou se repete", () => {
    const r = linhasDoExperimento(exp, [a, b], [{ id: "1", rascunho_id: "a", zernio_post_id: "criado-b" }]);
    expect(r).toEqual({ linhas: [], conflitos: 1 });
    const dupla = [
      { id: "1", rascunho_id: "a" },
      { id: "2", zernio_post_id: "criado-a" },
    ];
    expect(linhasDoExperimento(exp, [a, b], dupla)).toEqual({ linhas: [], conflitos: 2 });
  });
  it("não mistura dois posts do mesmo dia", () => {
    const m = [
      { id: "1", data: "2027-01-04", zernio_id: "an-1", zernio_post_id: "criado-a" },
      { id: "2", data: "2027-01-04", zernio_id: "an-2", zernio_post_id: "criado-b" },
      { id: "3", data: "2027-01-04" },
    ];
    expect(ids(m)).toEqual(["1", "2"]);
  });
});

describe("agendamentos feitos fora do painel", () => {
  const sp = () => ["2027-01-09", "12:30"];
  const post = (id: string, extra: Record<string, unknown> = {}) => ({
    _id: id,
    status: "scheduled",
    content: "Aviso\nresto",
    platforms: [{ platform: "linkedin", scheduledFor: "2027-01-09T15:30:00Z" }],
    ...extra,
  });
  it("mostra só o que não tem post no painel, sem criar nada", () => {
    const lidos = lerAgendados(
      [post("x"), post("y"), post("z", { externalId: "chave" }), post("w", { status: "published" })],
      sp,
    );
    const rascunhos = [pauta("a", { zernio_id: "y" }), pauta("b", { zernio_chave: "chave" })];
    const fora = semPostNoPainel(lidos, rascunhos, "2027-01-01");
    expect(fora).toEqual([{ zernio_id: "x", externalId: "", data: "2027-01-09", hora: "12:30", trecho: "Aviso" }]);
    const itens = itensDoCalendario({ rascunhos: [], ideias: [], experimentos: [], externos: fora });
    expect(itens).toMatchObject([{ natureza: "externo", etapa: "agendada", real: "zernio", hora: "12:30" }]);
    expect(rascunhos).toHaveLength(2);
  });
});

describe("materiais da aprovação", () => {
  const ids = (r: Record<string, unknown>) => checklist(r).faltam.map((f) => f.id);
  const marcas: Record<string, string> = { versao_pt: "ok", revisao_tecnica: "ok", revisao_editorial: "ok" };
  const aula = { ...pauta("m", { categoria: "mini-aula" }), materiais: marcas };
  it("aceita GIF ou diagrama e cobra a descrição", () => {
    expect(ids(aula)).toEqual(["alt", "didatico"]);
    expect(ids({ ...aula, materiais: { ...aula.materiais, gif: "ok", alt: "ok" } })).toEqual([]);
  });
  it("só dispensa obrigatório com justificativa", () => {
    const m = { ...aula.materiais, didatico: "na", alt: "na" };
    expect(ids({ ...aula, materiais: m })).toEqual(["alt", "didatico"]);
    expect(ids({ ...aula, materiais: m, excecoes: { didatico: "sem imagem", alt: "sem imagem" } })).toEqual([]);
  });
  it("cobra imagem nos dois idiomas quando há versão em inglês e não cobra o que já estava agendado", () => {
    expect(ids({ ...aula, devto: "English text" })).toContain("imagem_idiomas");
    expect(checklist({ ...aula, status: "agendado", materiais: undefined })).toMatchObject({ avaliado: false, faltam: [] });
  });
});
