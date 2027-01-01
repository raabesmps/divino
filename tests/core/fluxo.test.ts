import { describe, expect, test } from "vitest";
import { acaoDaPauta, camposDoAgendamento, passoDaPauta, planoDaPauta, situacaoDaPauta } from "../../src/core/fluxo";

const importados = [
  {
    resultado: "vinculado",
    pauta: "2027-03-12-exemplo",
    planejamento: { dia_sugerido: "2027-03-12", horario_sugerido: "08:30" },
  },
];

describe("passo e próxima ação", () => {
  test.each([
    [{ categoria: "espontânea", opcao: 1, status: "rascunho" }, 0, "aceitar", "Pauta"],
    [{ categoria: "espontânea", opcao: 1, status: "rascunho", escolhida: "sim" }, 1, "aprovar", "Rascunho"],
    [{ categoria: "artigo", status: "rascunho" }, 1, "aprovar", "Rascunho"],
    [{ status: "aprovado" }, 2, "preparar", "Aprovado, falta agendar"],
    [{ status: "agendado", zernio_id: "x" }, 3, "conferir", "Agendado no Zernio"],
    [{ status: "agendado" }, 3, "conferir", "Agendado por fora"],
    [{ status: "publicado" }, 4, "metricas", "Publicado"],
    [{ status: "descartado" }, -1, "recuperar", "Descartado"],
  ])("%o", (r, passo, acao, situacao) => {
    expect(passoDaPauta(r)).toBe(passo);
    expect(acaoDaPauta(r)).toBe(acao);
    expect(situacaoDaPauta(r)).toBe(situacao);
  });
  test("com a área aberta, a ação é confirmar", () => {
    expect(acaoDaPauta({ status: "aprovado" }, true)).toBe("confirmar");
  });
});

describe("horário do planejamento", () => {
  const post = { muse_id: "2027-03-12-exemplo", dia_sugerido: "2027-03-12" };
  test("vem do planejamento vinculado quando o post não tem", () => {
    expect(planoDaPauta(post, importados)).toEqual({ dia: "2027-03-12", hora: "08:30" });
    expect(camposDoAgendamento(post, importados, "2027-03-10", "12:30")).toEqual({
      data: "2027-03-12",
      hora: "08:30",
      doPlano: true,
    });
  });
  test("o que ela escreveu no post vale mais", () => {
    expect(planoDaPauta({ ...post, hora_planejada: "18:00" }, importados).hora).toBe("18:00");
  });
  test("agendamento existente não é trocado", () => {
    const r = { ...post, agendar_data: "2027-03-20", agendar_hora: "09:15" };
    expect(camposDoAgendamento(r, importados, "2027-03-10", "12:30")).toEqual({
      data: "2027-03-20",
      hora: "09:15",
      doPlano: false,
    });
  });
  test("sem vínculo usa o padrão, e data vencida fica em branco", () => {
    expect(camposDoAgendamento({ dia_sugerido: "2027-03-01" }, importados, "2027-03-10", "12:30")).toEqual({
      data: "",
      hora: "12:30",
      doPlano: false,
    });
  });
});
