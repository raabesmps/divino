import { describe, expect, it } from "vitest";
import {
  PROJETO_INICIAL as P,
  hojeNoFuso,
  lerLeituras,
  lerProjeto,
  metaDoMes,
  painel5k,
  revisarMetas,
  semearProjeto,
} from "../../src/core/projeto5k";
import { somarDias } from "../../src/core/datas";

// tudo inventado
const z = (data: string, total: number) => ({ data, total, fonte: "zernio" });
const m = (data: string, total: number) => ({ data, total });
/** Uma leitura oficial por dia, de `de` em diante, ganhando `passo` por dia. */
const serie = (de: string, dias: number, inicio: number, passo: number) =>
  Array.from({ length: dias }, (_, i) => z(somarDias(de, i), inicio + i * passo));

describe("configuração", () => {
  it("guarda a baseline, o período e a curva originais", () => {
    expect(P).toMatchObject({ baseline: 585, baselineData: "2026-12-29", inicio: "2027-01-01", fim: "2027-12-31", meta: 5000 });
    expect(P.versoes[0]!.curva).toEqual([800, 1050, 1350, 1650, 2000, 2350, 2750, 3150, 3600, 4050, 4500, 5000]);
    expect(painel5k(P, [], "2027-01-01").marcos.map((x) => x.meta)).toEqual([1350, 2350, 3600, 5000]);
  });
  it("semeia uma vez só e nunca sobrescreve", () => {
    const salvo = semearProjeto(undefined)!;
    expect(salvo).toEqual(P);
    expect(semearProjeto(salvo)).toBeNull();
    expect(semearProjeto({ meta: 9000 })).toBeNull();
    expect(lerProjeto({ meta: 9000 }).meta).toBe(9000);
  });
  it("configuração inválida não derruba o cálculo", () => {
    expect(lerProjeto({ baseline: "x", versoes: [{ de: "ontem", curva: [1] }] })).toEqual(P);
  });
  it("revisão trimestral preserva o plano original e não muda meses anteriores", () => {
    const nova = P.versoes[0]!.curva.map((n) => n + 100);
    const r = revisarMetas(P, "2027-04-01", nova, "revisão do 1º trimestre");
    expect(r.versoes).toHaveLength(2);
    expect(r.versoes[0]).toEqual(P.versoes[0]);
    expect(P.versoes).toHaveLength(1);
    expect([metaDoMes(r, 3), metaDoMes(r, 4)]).toEqual([1350, 1750]);
    expect(() => revisarMetas(P, "2027-04-01", [1, 2], "curta")).toThrow();
  });
  it("o dia é o de São Paulo", () => {
    expect(hojeNoFuso(new Date("2027-01-02T01:30:00Z"), P.fuso)).toBe("2027-01-01");
  });
});

describe("leituras", () => {
  it("ausência não vira zero e o oficial vence no mesmo dia", () => {
    const ls = lerLeituras(
      [
        { data: "2027-01-02", total: "" },
        { data: "2027-01-03", total: null },
        { data: "2027-01-04" },
        z("2027-01-05", 610),
        m("2027-01-05", 999),
        m("2027-01-06", 612),
        z("2026-12-01", 500),
        z("2027-02-01", 900),
      ],
      P,
      "2027-01-10",
    );
    expect(ls).toEqual([
      { data: "2027-01-05", total: 610, origem: "oficial" },
      { data: "2027-01-06", total: 612, origem: "manual" },
    ]);
  });
  it("manual mais novo aparece à parte, sem tomar o lugar do oficial", () => {
    const p = painel5k(P, [z("2027-01-05", 610), m("2027-01-08", 700)], "2027-01-10");
    expect(p.atual!.total).toBe(610);
    expect(p.manualRecente!.total).toBe(700);
  });
  it("sem nenhuma oficial usa a manual, identificada", () => {
    const p = painel5k(P, [m("2027-01-05", 610)], "2027-01-06");
    expect(p.atual!.origem).toBe("manual");
    expect(p.oficial).toBeNull();
    expect(p.defasagem).toBeNull();
  });
  it("sem leitura nenhuma, tudo que depende dela é indisponível", () => {
    const p = painel5k(P, [], "2027-01-01");
    for (const k of [
      "atual",
      "crescimento",
      "noMes",
      "progressoTotal",
      "restantes",
      "necessarioPorDia",
      "distanciaDaMeta",
      "observado",
    ] as const)
      expect(p[k], k).toBeNull();
    expect(p.meses.every((x) => x.leitura === null && x.crescimento === null)).toBe(true);
  });
});

describe("indicadores", () => {
  const p = painel5k(P, [z("2027-01-29", 790), z("2027-02-10", 900)], "2027-02-10");
  it("crescimento, progresso e distância", () => {
    expect(p.crescimento).toBe(315);
    expect(p.noMes).toBe(110);
    expect(p.progressoTotal).toBeCloseTo(0.18);
    expect(p.progressoIncremental).toBeCloseTo(315 / 4415);
    expect(p.restantes).toBe(4100);
    expect([p.metaDoMes, p.distanciaDaMeta]).toEqual([1050, -150]);
  });
  it("ritmo necessário conta hoje e vai até 31/12", () => {
    expect(p.diasRestantes).toBe(325);
    expect(p.necessarioPorDia).toBeCloseTo(4100 / 325);
    expect(p.necessarioPorSemana).toBeCloseTo((4100 / 325) * 7);
    expect(painel5k(P, [z("2027-12-31", 4990)], "2027-12-31").necessarioPorSemana).toBe(10);
  });
  it("meses: fechado, em andamento e futuro", () => {
    expect(p.meses[0]).toMatchObject({ situacao: "meta não atingida", crescimento: 205, planejado: 215, diferenca: -10 });
    expect(p.meses[1]!.situacao).toBe("em andamento");
    expect(p.meses[2]).toMatchObject({ situacao: "futuro", leitura: null });
  });
  it("leitura de começo de mês não fecha o mês, e lacuna não gera crescimento", () => {
    const q = painel5k(P, [z("2027-01-05", 650), z("2027-03-31", 1360)], "2027-04-02");
    expect(q.meses[0]!.situacao).toBe("sem fechamento");
    expect(q.meses[1]!.situacao).toBe("sem dado");
    expect(q.meses[2]).toMatchObject({ situacao: "meta atingida", crescimento: null });
    expect(q.marcos[0]).toMatchObject({ situacao: "atingido", em: "2027-03-31" });
  });
  it("desatualizado depois de 7 dias", () => {
    expect(painel5k(P, [z("2027-02-03", 850)], "2027-02-10").desatualizado).toBe(false);
    expect(painel5k(P, [z("2027-02-02", 850)], "2027-02-10")).toMatchObject({ desatualizado: true, defasagem: 8 });
  });
});

describe("projeções", () => {
  it("usa janelas de 7, 14 e 30 dias só quando há dados", () => {
    const p = painel5k(P, serie("2027-03-01", 15, 1000, 10), "2027-03-15");
    expect(p.janelas.map((j) => j?.dias ?? null)).toEqual([7, 14, null]);
    expect(p.observado).toMatchObject({ dias: 14, porDia: 10, noFim: 1140 + 10 * 291, alcanca: null });
  });
  it("duas leituras muito próximas não bastam", () => {
    expect(painel5k(P, [z("2027-03-14", 1000), z("2027-03-15", 1100)], "2027-03-15").observado).toBeNull();
  });
  it("não mistura oficial com manual", () => {
    expect(painel5k(P, [m("2027-03-08", 900), z("2027-03-15", 1100)], "2027-03-15").observado).toBeNull();
  });
  it("crescimento negativo projeta para baixo, sem passar de zero", () => {
    const j = painel5k(P, serie("2027-03-01", 8, 100, -10), "2027-03-08").observado!;
    expect(j.porDia).toBe(-10);
    expect([j.noFim, j.alcanca]).toEqual([0, null]);
  });
  it("informa o dia em que alcançaria a meta", () => {
    const j = painel5k(P, serie("2027-03-01", 8, 4000, 100), "2027-03-08").observado!;
    expect(j.alcanca).toBe("2027-03-11");
  });
  it("meta atingida e projeto encerrado", () => {
    const p = painel5k(P, serie("2027-12-01", 8, 5000, 10), "2027-12-08");
    expect(p).toMatchObject({ restantes: 0, necessarioPorDia: 0 });
    expect(p.observado!.alcanca).toBeNull();
    const fim = painel5k(P, [z("2027-12-31", 4000), z("2028-01-05", 6000)], "2028-01-10");
    expect(fim).toMatchObject({ fase: "encerrado", diasRestantes: 0, necessarioPorDia: null, observado: null });
    expect(fim.atual!.total).toBe(4000);
  });
  it("antes de começar", () => {
    const p = painel5k(P, [z("2026-12-29", 585)], "2026-12-30");
    expect(p).toMatchObject({ fase: "antes", diasRestantes: 365 });
    expect(p.meses.every((x) => x.situacao === "futuro")).toBe(true);
  });
});
