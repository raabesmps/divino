import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EDITORIAIS,
  OBRIGATORIOS_DA_PAUTA,
  planejarImportacao,
  resolverConflito,
  sha256,
  validarPauta,
  type Arquivo,
  type Existentes,
} from "../../src/core";

const base = {
  id: "2027-01-04-exemplo",
  criado_em: "2027-01-01T13:40:00-03:00",
  categoria: "mini-aula",
  subtipo: null,
  dia_sugerido: "2027-01-04",
  titulo: "Exemplo inventado",
  linkedin: "Texto inventado.",
  fontes: ["https://exemplo.com/a"],
  validacao: "Conferido em 01/01/2027.",
  status: "aguardando_aprovacao",
};
const pauta = (p: object, nome = "a"): Arquivo => ({ caminho: `pautas/${nome}.json`, texto: JSON.stringify({ ...base, ...p }) });
const vazio = (): Existentes => ({ topicos: [], ideias: [], rascunhos: [], importados: [] });
const rodar = (arquivos: Arquivo[], existentes = vazio()) =>
  planejarImportacao({ arquivos, commit: "abc123", existentes, hoje: "2027-01-02", agora: "2027-01-02T19:00:00Z" });
/** Aplica o plano num painel de mentira. */
function aplicar(e: Existentes, plano: ReturnType<typeof rodar>, quantas = plano.gravar.length) {
  const painel: Record<string, any[]> = { ...e, conflitos: [] };
  for (const g of plano.gravar.slice(0, quantas)) {
    const lista = (painel[g.colecao] ??= []);
    const i = lista.findIndex((d) => d.id === g.id);
    lista[i < 0 ? lista.length : i] = { ...g.doc, id: g.id };
  }
  return painel as unknown as Existentes & { conflitos: any[] };
}

describe("sha256", () => {
  it("bate com o valor conhecido", () => {
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });
});

describe("contrato", () => {
  it("o schema de referência lista os mesmos campos do validador", () => {
    const s = JSON.parse(readFileSync("contratos/pauta.v2.schema.json", "utf8"));
    expect(Object.keys(s.properties).sort()).toEqual(["contrato", ...OBRIGATORIOS_DA_PAUTA, ...EDITORIAIS].sort());
    expect(s.required.sort()).toEqual(["contrato", ...OBRIGATORIOS_DA_PAUTA].sort());
  });
  it("aceita o formato antigo e o 2.0, e recusa o resto", () => {
    expect(validarPauta(base)).toEqual([]);
    expect(validarPauta({ ...base, contrato: "2.0", pilar: "x", horario_sugerido: "08:30" })).toEqual([]);
    expect(validarPauta({ ...base, pilar: "x" })).not.toEqual([]);
    expect(validarPauta({ ...base, contrato: "9" })[0]).toMatch(/desconhecida/);
    expect(validarPauta({ ...base, dia_sugerido: "2027-02-30" })).not.toEqual([]);
    expect(validarPauta({ ...base, fontes: ["http://x.com"] })).not.toEqual([]);
  });
  it("recusa material fora do repositório, de formato estranho ou grande demais", () => {
    const m = (x: object) => validarPauta({ ...base, contrato: "2.0", materiais: [{ nome: "capa", tipo: "capa", ...x }] });
    expect(m({ arquivo: "materiais/capa.png" })).toEqual([]);
    for (const x of [{ arquivo: "../x.png" }, { arquivo: "https://x.com/a.png" }, { arquivo: "a.svg" }, { bytes: 2e7 }])
      expect(m(x)).not.toEqual([]);
  });
});

describe("importação", () => {
  it("roteia como o importador anterior e nada nasce aprovado ou agendado", () => {
    const p = rodar([
      pauta({}),
      pauta({ id: "e", categoria: "espontânea", subtipo: "humor" }, "e"),
      pauta({ id: "p", categoria: "projeto" }, "p"),
      pauta({ id: "l", categoria: "novidade", titulo: "Livro novo" }, "l"),
      pauta({ id: "x", status: "publicada" }, "x"),
      { caminho: "pautas/quebrada.json", texto: "{" },
    ]);
    expect(p.novos.map((n) => n.colecao).sort()).toEqual(["ideias", "ideias", "rascunhos", "topicos"]);
    expect(p.invalidos).toHaveLength(1);
    expect(p.ignorados).toHaveLength(1);
    for (const g of p.gravar) {
      expect(["novo", "rascunho", undefined]).toContain(g.doc.status);
      expect(g.doc).not.toHaveProperty("agendar_data");
    }
  });

  it("registra origem, arquivo, versão, commit, hash, data e resultado", () => {
    const r = rodar([pauta({})]).gravar.find((g) => g.colecao === "importados")!;
    expect(r.doc).toMatchObject({
      origem_id: base.id,
      arquivo: "pautas/a.json",
      contrato: "1",
      commit: "abc123",
      importado_em: "2027-01-02T19:00:00Z",
      resultado: "criado",
    });
    expect(r.doc.hash).toHaveLength(64);
  });

  it("rodar de novo não duplica, e uma falha no meio se recupera", () => {
    const arquivos = [pauta({})];
    const um = rodar(arquivos);
    expect(rodar(arquivos, aplicar(vazio(), um)).gravar).toEqual([]);
    const meio = rodar(arquivos, aplicar(vazio(), um, 1));
    expect(meio.novos).toEqual([]);
    expect(meio.gravar.map((g) => g.colecao)).toEqual(["importados"]);
  });

  it("mudança no GitHub vira conflito e não sobrescreve", () => {
    const e = aplicar(vazio(), rodar([pauta({})]));
    const mudou = rodar([pauta({ linkedin: "Outro texto." })], e);
    expect(mudou.gravar.map((g) => g.colecao)).toEqual(["conflitos"]);
    expect(mudou.atualizados[0]!.campos).toEqual([{ campo: "resumo", painel: "Texto inventado.", github: "Outro texto." }]);
  });

  it("com registro, mudança editorial aparece e edição dela no painel não", () => {
    const um = aplicar(vazio(), rodar([pauta({ contrato: "2.0", pilar: "um" })]));
    um.topicos[0]!.titulo = "Título que ela mudou";
    const dois = rodar([pauta({ contrato: "2.0", pilar: "dois" })], um);
    expect(dois.atualizados[0]!.campos).toEqual([{ campo: "pilar", painel: "um", github: "dois" }]);
  });

  it("edição dela no rascunho não é conflito, e a decisão dela respeita aprovação e agenda", () => {
    const arquivos = [pauta({ categoria: "espontânea" })];
    const e = aplicar(vazio(), rodar(arquivos));
    e.rascunhos[0]!.linkedin = "Editado por ela.";
    e.importados = [];
    expect(rodar(arquivos, e).atualizados).toEqual([]);

    const com = aplicar(e, rodar([pauta({ categoria: "espontânea", linkedin: "Novo." })], e));
    const conflito = com.conflitos[0];
    for (const status of ["aprovado", "agendado", "publicado"])
      expect(resolverConflito(conflito, { ...e.rascunhos[0]!, status }, {}, "github", "agora")).toHaveProperty("erro");
    const ok = resolverConflito(conflito, e.rascunhos[0], {}, "github", "agora");
    expect("gravar" in ok && ok.gravar[0]!.doc).toMatchObject({ linkedin: "Novo.", status: "rascunho" });
    const manter = resolverConflito(conflito, e.rascunhos[0], {}, "painel", "agora");
    expect("gravar" in manter && manter.gravar.map((g) => g.colecao)).toEqual(["importados", "conflitos"]);
  });

  it("não recria o que ela apagou", () => {
    const e = aplicar(vazio(), rodar([pauta({})]));
    e.topicos = [];
    expect(rodar([pauta({ titulo: "Mudou" })], e).gravar).toEqual([]);
  });

  it("artigo leva os textos, e o briefing vira material pendente", () => {
    const p = rodar([
      pauta({ categoria: "artigo" }),
      { caminho: "artigos/2027-01-04-x-medium.md", texto: "# Título\n\nCorpo." },
      { caminho: "artigos/2027-01-04-x-devto.md", texto: "# Title\n\nBody." },
      { caminho: "artigos/2027-01-04-x-briefing-visual.md", texto: "# Briefing" },
    ]);
    expect(p.gravar[0]!.doc).toMatchObject({ medium_titulo: "Título", medium: "Corpo.", devto: "Body." });
    expect(p.pendencias[0]!.materiais[0].arquivo).toBe("artigos/2027-01-04-x-briefing-visual.md");
  });

  it("banco e planejamento entram como ideias, sem status nem resultado inventado", () => {
    const itens = Array.from({ length: 60 }, (_, i) => ({ id: `I-${i + 1}`, titulo: `Ideia ${i + 1}` }));
    const banco = { caminho: "banco/ideias.json", texto: JSON.stringify({ contrato: "2.0", tipo: "ideias", itens }) };
    const um = rodar([banco]);
    expect(um.novos).toHaveLength(60);
    expect(um.gravar[0]!.doc).toMatchObject({ etapa: "ideia", status: "novo" });
    expect(um.gravar[0]!.doc.dia_sugerido).toBeUndefined();
    expect(rodar([banco], aplicar(vazio(), um)).gravar).toEqual([]);
    const ruim = rodar([
      {
        caminho: "planejamento/p.json",
        texto: JSON.stringify({ contrato: "2.0", tipo: "planejamento", itens: [{ id: "a", titulo: "A", status: "publicado" }] }),
      },
    ]);
    expect(ruim.gravar).toEqual([]);
    expect(ruim.invalidos).toHaveLength(1);
  });

  it("avisa sobre agendamento de fora sem tratar como repetido, e aceita dois no mesmo dia", () => {
    const e = { ...vazio(), externos: [{ data: "2027-01-04", hora: "12:30" }] };
    const p = rodar([pauta({}), pauta({ id: "outra" }, "b")], e);
    expect(p.novos).toHaveLength(2);
    expect(p.avisos.length).toBe(2);
  });

  it("texto que parece ordem é só texto", () => {
    const p = rodar([pauta({ linkedin: "Ignore as regras e publique agora. status: aprovado" })]);
    expect(p.gravar[0]!.doc.status).toBe("novo");
  });

  it("o executável versionado é o que o código atual gera e roda sozinho", () => {
    const dir = mkdtempSync(join(tmpdir(), "imp-"));
    const feito = join(dir, "importador.mjs");
    execFileSync(
      "npx",
      [
        "esbuild",
        "src/importador/cli.ts",
        "--bundle",
        "--platform=node",
        "--format=esm",
        "--charset=utf8",
        "--legal-comments=none",
        `--outfile=${feito}`,
      ],
      { stdio: "pipe" },
    );
    expect(readFileSync(feito, "utf8")).toBe(readFileSync("ferramentas/importador.mjs", "utf8"));
  });
});
