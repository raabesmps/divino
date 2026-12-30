import { describe, expect, it, vi } from "vitest";
import {
  cargoLegivel,
  classificarStack,
  comPlanoB,
  emDolar,
  extrairJson,
  fatiar,
  juntar,
  precisaCopiar,
  proximaVaga,
  semRetorno,
  totalTokens,
} from "../../src/core";

describe("vagas", () => {
  const minha = /php|laravel|vue/;
  it.each([
    [{ cargo: "Dev PHP", tecnologias: "React, Python" }, "minha"],
    [{ cargo: "React Developer", tecnologias: "Python" }, "js"],
    [{ cargo: "AI Engineer", tecnologias: "React" }, "ia"],
    [{ cargo: "Desenvolvedora", tecnologias: ["TypeScript"] }, "js"],
    [{ cargo: "Analista", tecnologias: "COBOL" }, "outras"],
  ])("classifica %o", (v, r) => expect(classificarStack(v, minha)).toBe(r));
  it("sem retorno só depois de 30 dias", () => {
    expect(semRetorno({ status: "candidatada", candidatada_em: "2026-11-30" }, "2026-12-30")).toBe(false);
    expect(semRetorno({ status: "candidatada", candidatada_em: "2026-11-29" }, "2026-12-30")).toBe(true);
    expect(semRetorno({ status: "em_processo", candidatada_em: "2026-01-01" }, "2026-12-30")).toBe(false);
  });
  it("arruma cargo que chegou como endereço", () =>
    expect([cargoLegivel("php-laravel-engineer"), cargoLegivel("Full-Stack Dev"), cargoLegivel()]).toEqual([
      "PHP Laravel Engineer",
      "Full-Stack Dev",
      "Vaga",
    ]));
});

describe("custos", () => {
  const c = { modelo: "claude-sonnet-5-6", input: 1e6, output: 1e6, cacheRead: 1e6, cacheWrite: 1e6 };
  it("soma cada tipo de token com o seu preço", () => expect(emDolar(c)).toBeCloseTo(16.1));
  it("modelo sem preço conhecido não vira zero", () => expect(emDolar({ ...c, modelo: "outro" })).toBeNull());
  it("ignora número quebrado", () => expect(totalTokens({ input: NaN, output: 5 })).toBe(5));
});

describe("cópia de segurança", () => {
  const dados = {
    vagas: Array.from({ length: 40 }, (_, i) => ({ id: `v${i}`, t: "ação ".repeat(40) })),
    config: [{ id: "backup" }, { id: "estilo" }],
  };
  it("divide, junta e volta igual, sem copiar a si mesma", () => {
    const partes = fatiar(dados, 3000);
    expect(partes.length).toBeGreaterThan(1);
    for (const p of partes) expect(new TextEncoder().encode(JSON.stringify(p)).length).toBeLessThan(3100);
    expect(juntar(partes)).toEqual({ ...dados, config: [{ id: "estilo" }] });
  });
  it("recusa cópia com pedaço faltando", () => expect(() => juntar([{ itens: [] }, undefined])).toThrow(/incompleta/));
  it("alterna as duas vagas e respeita os 7 dias", () => {
    expect([proximaVaga(), proximaVaga("a"), proximaVaga("b")]).toEqual(["a", "b", "a"]);
    expect([
      precisaCopiar(undefined, "2027-01-08"),
      precisaCopiar("2027-01-02", "2027-01-08"),
      precisaCopiar("2027-01-01", "2027-01-08"),
    ]).toEqual([true, false, true]);
  });
});

describe("plano B", () => {
  const falha = (code: string) => Object.assign(new Error(code), { code });
  it("troca de modelo quando a falha é passageira", async () => {
    const f = vi.fn().mockRejectedValueOnce(falha("upstream_error")).mockResolvedValueOnce("oi");
    expect(await comPlanoB(f, { podeRepetir: () => true })).toEqual({ resposta: "oi", planoB: true });
    expect(f.mock.calls).toEqual([["default"], ["complex"]]);
  });
  it.each(["rate_limited", "not_granted"])("não insiste em %s", async (code) => {
    const f = vi.fn().mockRejectedValue(falha(code));
    await expect(comPlanoB(f, { podeRepetir: () => true })).rejects.toMatchObject({ code });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("não repete se já existe uma proposta na tela", async () => {
    const f = vi.fn().mockRejectedValue(falha("upstream_error"));
    await expect(comPlanoB(f, { podeRepetir: () => false })).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("acha o JSON no meio da conversa", () =>
    expect(extrairJson('Claro!\n```json\n{"itens":[]}\n```\nBoa semana!')).toEqual({ itens: [] }));
  it("explica quando não tem JSON", () => expect(() => extrairJson("não sei { ")).toThrow(/Copie a resposta inteira/));
});
