import { describe, expect, it } from "vitest";
import { acharChoques, chaveTitulo, ehData, ehHora, somarDias, type Compromisso } from "../../src/core";

const ev = (id: string, title: string, start: string, end: string, mais: Partial<Compromisso> = {}): Compromisso => ({
  id,
  title,
  date: "2027-01-04",
  start,
  end,
  ...mais,
});
const agora = { dia: "2027-01-04", hora: "08:00" };

describe("choques", () => {
  it("acha sobreposição parcial", () =>
    expect(acharChoques([ev("a", "Aula", "12:15", "13:45"), ev("b", "Entrevista", "12:30", "13:00")], agora)).toHaveLength(1));
  it("um termina quando o outro começa: não é choque", () =>
    expect(acharChoques([ev("a", "Aula", "12:00", "13:00"), ev("b", "Almoço", "13:00", "14:00")], agora)).toEqual([]));
  it("dias diferentes não batem", () =>
    expect(
      acharChoques([ev("a", "Aula", "12:00", "13:00"), ev("b", "Almoço", "12:00", "13:00", { date: "2027-01-05" })], agora),
    ).toEqual([]));
  it("ignora dia todo, tempo livre e post automático", () =>
    expect(
      acharChoques(
        [
          ev("a", "Aula", "12:00", "13:00"),
          ev("b", "Feriado", "12:00", "13:00", { all: true }),
          ev("c", "Lembrete", "12:00", "13:00", { free: true }),
          ev("d", "Agendado no Zernio: post", "12:00", "13:00"),
        ],
        agora,
      ),
    ).toEqual([]));
  it("o mesmo compromisso nas duas agendas não é choque", () =>
    expect(
      acharChoques([ev("a", "[ESTUDO] 📚 Aula", "12:00", "13:00"), ev("b", "aula", "12:00", "13:00", { outra: true })], agora),
    ).toEqual([]));
  it("não avisa do que já passou hoje", () =>
    expect(acharChoques([ev("a", "Aula", "06:00", "07:00"), ev("b", "Corrida", "06:30", "07:30")], agora)).toEqual([]));
});

describe("datas e títulos", () => {
  it("recusa data que não existe", () =>
    expect([ehData("2027-02-28"), ehData("2027-02-31"), ehData("28/02/2027"), ehData("")]).toEqual([true, false, false, false]));
  it("recusa hora impossível", () => expect([ehHora("23:59"), ehHora("24:00"), ehHora("9:00")]).toEqual([true, false, false]));
  it("vira o ano", () => expect(somarDias("2026-12-31", 1)).toBe("2027-01-01"));
  it("compara títulos sem etiqueta, emoji e acento", () =>
    expect(chaveTitulo("[FÍSICO] 🏋️ Caminhada rápida!")).toBe("caminhada rapida"));
});
