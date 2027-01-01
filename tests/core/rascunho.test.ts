import { describe, expect, it } from "vitest";
import { rascunhoDaPauta } from "../../src/core";

const CATS = ["novidade", "artigo", "projeto", "mini-aula", "espontânea"];

describe("pauta do Muse que vira rascunho", () => {
  const artigo = {
    categoria: "Muse · artigo",
    resumo: "Texto do post.",
    url: "https://exemplo.com/fonte",
    medium: "Corpo",
    medium_titulo: "Título",
    devto: "Body",
    devto_titulo: "Title",
    porque: "não vai",
    muse_id: "2027-01-06-x",
  };

  it("artigo continua artigo e leva os dois textos", () => {
    const r = rascunhoDaPauta(artigo, "topicos", CATS);
    expect(r).toMatchObject({ categoria: "artigo", medium: "Corpo", devto: "Body", muse_id: "2027-01-06-x" });
    expect(r).toMatchObject({ medium_titulo: "Título", devto_titulo: "Title" });
    expect(r).not.toHaveProperty("porque");
  });

  it("não repete o link que já está no texto", () => {
    const r = rascunhoDaPauta({ ...artigo, resumo: "Fonte: https://exemplo.com/fonte" }, "topicos", CATS);
    expect(r.linkedin).toBe("Fonte: https://exemplo.com/fonte");
    expect(rascunhoDaPauta(artigo, "topicos", CATS).linkedin).toBe("Texto do post.\n\nhttps://exemplo.com/fonte");
  });

  it("mini-aula, projeto e nota mantêm o comportamento", () => {
    expect(rascunhoDaPauta({ categoria: "Muse · mini-aula" }, "topicos", CATS).categoria).toBe("mini-aula");
    expect(rascunhoDaPauta({}, "projetos", CATS).categoria).toBe("projeto");
    expect(rascunhoDaPauta({ texto: "anotação" }, "notas", CATS)).toEqual({
      categoria: "novidade",
      linkedin: "anotação",
    });
  });
});
