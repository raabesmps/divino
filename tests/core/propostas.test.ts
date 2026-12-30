import { describe, expect, it } from "vitest";
import { marcarChoques, periodo, validarItens, type Compromisso } from "../../src/core";

const ev = (
  id: string,
  title: string,
  date: string,
  start: string,
  end: string,
  mais: Partial<Compromisso> = {},
): Compromisso => ({ id, title, date, start, end, ...mais });
const academia = ev("a1", "[FÍSICO] Academia", "2027-01-05", "11:30", "12:30");
const entrevista = ev("b1", "Entrevista", "2027-01-05", "15:00", "16:00", { outra: true });
const ctx = {
  conhecidos: new Map([academia, entrevista].map((e) => [e.id, e])),
  hoje: "2027-01-04",
  cores: { "6": 1 },
  soLeitura: "Entrevistas",
};
const validar = (...itens: object[]) => validarItens(itens, ctx);
const novo = { acao: "criar", titulo: "Treino", data: "2027-01-05", inicio: "09:00", fim: "10:00" };

describe("o que a IA não consegue fazer passar", () => {
  it.each([
    ["ação inventada", { ...novo, acao: "limpar" }, /ação inválida/],
    ["id inventado", { acao: "apagar", id: "zz" }, /id desconhecido/],
    ["mexer na agenda só de leitura", { acao: "mudar", id: "b1", inicio: "17:00", fim: "18:00" }, /só leitura/],
    ["apagar da agenda só de leitura", { acao: "apagar", id: "b1" }, /só leitura/],
    ["sem título", { ...novo, titulo: " " }, /falta o título/],
    ["data que não existe", { ...novo, data: "2027-02-31" }, /data inválida/],
    ["data que já passou", { ...novo, data: "2027-01-03" }, /já passou/],
    ["mudar para o passado", { acao: "mudar", id: "a1", data: "2027-01-01" }, /já passou/],
    ["hora impossível", { ...novo, inicio: "25:00", fim: "26:00" }, /horário inválido/],
    ["fim antes do começo", { ...novo, inicio: "10:00", fim: "09:00" }, /horário inválido/],
    ["item vazio", null as unknown as object, /ação inválida/],
  ])("%s", (_, item, erro) => expect(() => validar(item)).toThrow(erro));
  it("lista vazia, enorme ou que não é lista", () => {
    expect(() => validarItens([], ctx)).toThrow(/vazia/);
    expect(() => validarItens({ itens: 1 }, ctx)).toThrow(/vazia/);
    expect(() => validar(...Array(61).fill(novo))).toThrow(/Máximo/);
  });
  it("o mesmo compromisso duas vezes", () =>
    expect(() => validar({ acao: "apagar", id: "a1" }, { acao: "mudar", id: "a1", inicio: "10:00", fim: "11:00" })).toThrow(
      /já está nesta lista/,
    ));
  it("período maior do que a agenda lida para conferir", () =>
    expect(() => periodo(validar(novo, { ...novo, data: "2027-06-05" }))).toThrow(/60 dias/));
});

describe("proposta aceita", () => {
  it("mudar mantém o que não foi dito e guarda como era", () => {
    const [o] = validar({ acao: "mudar", id: "a1", inicio: "10:30", fim: "11:30" });
    expect(o).toMatchObject({ titulo: "[FÍSICO] Academia", data: "2027-01-05", inicio: "10:30", antes: "05/01 11:30 às 12:30" });
  });
  it("cor desconhecida não passa", () => expect(validar({ ...novo, cor: "99" })[0].cor).toBe(""));
  it("dia todo é permitido", () => expect(validar({ ...novo, inicio: "", fim: "" })[0].inicio).toBe(""));
});

describe("choques da proposta", () => {
  it("avisa de choque com a entrevista", () =>
    expect(marcarChoques(validar({ ...novo, inicio: "15:30", fim: "16:30" }), [academia, entrevista])[0]).toMatch(
      /Entrevista \(15:00 às 16:00\)/,
    ));
  it("avisa de choque entre itens da mesma lista", () =>
    expect(marcarChoques(validar(novo, { ...novo, titulo: "Aula", inicio: "09:30", fim: "10:30" }), [])).toHaveLength(2));
  it("o horário que está sendo liberado não conta", () =>
    expect(marcarChoques(validar({ acao: "apagar", id: "a1" }, { ...novo, inicio: "11:30", fim: "12:30" }), [academia])).toEqual(
      [],
    ));
  it("avisa de compromisso repetido", () =>
    expect(marcarChoques(validar({ ...novo, titulo: "academia", inicio: "11:30", fim: "12:30" }), [academia])[0]).toMatch(
      /já existe um igual/,
    ));
});
