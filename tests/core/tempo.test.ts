import { describe, expect, it } from "vitest";
import { guardarTempos, resumirTempo } from "../../src/core";

const r = (h: string, seg: number) => ({
  fired_at: `${h}Z`,
  finished_at: new Date(Date.parse(`${h}Z`) + seg * 1000).toISOString(),
});
const hoje = "2027-01-08";

describe("guardar o tempo das rodadas", () => {
  it("anota a duração e não grava de novo a mesma rodada", () => {
    const t = guardarTempos({}, { a: r("2027-01-08T10:00:00", 61) }, hoje)!;
    expect(t).toEqual({ a: { "2027-01-08T10:00:00Z": 61 } });
    expect(guardarTempos(t, { a: r("2027-01-08T10:00:00", 61) }, hoje)).toBeNull();
  });
  it("ignora rodada em andamento, sem dados ou com relógio impossível", () =>
    expect(
      guardarTempos(
        {},
        { a: { fired_at: "2027-01-08T10:00:00Z" }, b: null, c: r("2027-01-08T10:00:00", -5), d: r("2027-01-08T10:00:00", 90000) },
        hoje,
      ),
    ).toBeNull());
  it("não altera o que recebeu e descarta o que passou de 120 dias", () => {
    const antes = { a: { "2026-01-01T10:00:00Z": 50 } };
    expect(guardarTempos(antes, { a: r("2027-01-08T10:00:00", 30) }, hoje)).toEqual({ a: { "2027-01-08T10:00:00Z": 30 } });
    expect(antes.a).toHaveProperty("2026-01-01T10:00:00Z");
  });
});

describe("resumo do período", () => {
  const ex = (id: string, quando: string, duracao_s?: number) => ({ id, quando, duracao_s });
  const somar = (l: ReturnType<typeof ex>[], g = {}) => resumirTempo(l, g, "2027-01-02", hoje);
  it("três etapas no mesmo dia são uma rodada", () =>
    expect(
      somar([
        ex("voluntariado-2027-01-03", "2027-01-03"),
        ex("eventos-2027-01-03", "2027-01-03"),
        ex("metricas-2027-01-03", "2027-01-03"),
      ]),
    ).toMatchObject({ rodadas: 1, medidas: 0, segundos: 0 }));
  it("quem põe a hora no id conta uma por uma", () =>
    expect(somar([ex("vagas-2027-01-03-0810", "2027-01-03", 60), ex("vagas-2027-01-03-1110", "2027-01-03", 90)])).toMatchObject({
      rodadas: 2,
      medidas: 2,
      segundos: 150,
    }));
  it("não soma as duas fontes", () =>
    expect(somar([ex("vagas-2027-01-03-0810", "2027-01-03", 60)], { "2027-01-03T11:10:00Z": 60 }).segundos).toBe(60));
  it("fora do período não entra", () =>
    expect(somar([ex("agenda-2027-01-01", "2027-01-01", 60)], { "2027-01-01T10:00:00Z": 60 })).toMatchObject({
      rodadas: 0,
      segundos: 0,
    }));
  it("avisa quando a última passa do dobro da média, só com amostra", () => {
    const g = (l: number[]) => Object.fromEntries(l.map((s, i) => [`2027-01-0${i + 2}T10:00:00Z`, s]));
    expect(somar([], g([60, 60, 60, 60, 130])).foraDoNormal).toBe(true);
    expect(somar([], g([60, 60, 60, 60, 110])).foraDoNormal).toBe(false);
    expect(somar([], g([60, 60, 400])).foraDoNormal).toBe(false);
  });
});
