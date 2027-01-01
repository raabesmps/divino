import { describe, expect, it } from "vitest";
import { ehMiniAula } from "../../src/core";

describe("categoria mini-aula", () => {
  it("reconhece a pauta importada e a digitada", () => {
    expect(ehMiniAula("Muse · mini-aula")).toBe(true);
    expect(ehMiniAula("mini-aula")).toBe(true);
  });
  it("não muda as outras categorias", () => {
    for (const c of ["Muse · novidade", "novidade", "projeto", "", undefined]) expect(ehMiniAula(c)).toBe(false);
  });
});
