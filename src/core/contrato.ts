/**
 * Contrato das pautas, sob controle do Divino. O repositório de conteúdo não define o que é aceito:
 * o que vale é o que está aqui e em contratos/. Versão 1 é o formato antigo, sem o campo "contrato".
 */
import { ehData, ehHora } from "./datas";

type Obj = Record<string, any>;

export const CONTRATO_ATUAL = "2.0";
export const CATEGORIAS = ["novidade", "mini-aula", "artigo", "projeto", "espontânea"] as const;
export const STATUS_DA_PAUTA = ["aguardando_aprovacao", "aprovada", "rejeitada", "publicada"] as const;
export const OBRIGATORIOS_DA_PAUTA = [
  "id",
  "criado_em",
  "categoria",
  "subtipo",
  "dia_sugerido",
  "titulo",
  "linkedin",
  "fontes",
  "validacao",
  "status",
] as const;
/** Campos editoriais da versão 2, todos opcionais. */
export const EDITORIAIS = [
  "semana_editorial",
  "pilar",
  "serie",
  "formato",
  "objetivo",
  "prioridade",
  "horario_sugerido",
  "idioma",
  "canal",
  "experimento",
  "artigos",
  "materiais",
  "revisao",
] as const;
export const CAMPOS_DA_IDEIA = [
  "id",
  "titulo",
  "resumo",
  "categoria",
  "dia_sugerido",
  "fontes",
  "tipo_publicacao",
  ...EDITORIAIS.filter((c) => c !== "artigos" && c !== "materiais" && c !== "revisao"),
] as const;

export const TIPOS_DE_MATERIAL = ["capa", "gif", "diagrama", "imagem", "video", "documento"] as const;
export const EXTENSOES = ["png", "jpg", "jpeg", "gif", "webp", "mp4", "pdf", "md"] as const;
export const TAMANHO_MAXIMO = 10 * 1024 * 1024;

const texto = (v: unknown) => typeof v === "string" && v.trim() !== "";
const opcional = (v: unknown) => v === null || typeof v === "string";

/** Caminho dentro do repositório, sem sair dele e sem endereço de fora. */
export const caminhoSeguro = (c: unknown): c is string =>
  typeof c === "string" && /^[\w][\w .\/-]{0,200}$/.test(c) && !c.split("/").includes("..") && !c.includes("//");

export function errosDeMaterial(m: any, i: number): string[] {
  const onde = `materiais[${i}]`;
  if (!m || typeof m !== "object") return [`${onde}: não é objeto`];
  const erros: string[] = [];
  const extra = Object.keys(m).filter((k) => !["nome", "tipo", "idioma", "versao", "arquivo", "alt", "bytes"].includes(k));
  if (extra.length) erros.push(`${onde}: campo fora do contrato (${extra.join(", ")})`);
  if (!texto(m.nome)) erros.push(`${onde}: falta o nome`);
  if (!TIPOS_DE_MATERIAL.includes(m.tipo)) erros.push(`${onde}: tipo inválido`);
  if (m.arquivo) {
    const ext = String(m.arquivo).split(".").pop()!.toLowerCase();
    if (!caminhoSeguro(m.arquivo)) erros.push(`${onde}: o arquivo precisa ser um caminho dentro do repositório`);
    else if (!(EXTENSOES as readonly string[]).includes(ext)) erros.push(`${onde}: formato .${ext} não aceito`);
  }
  if (m.bytes !== undefined && !(Number.isInteger(m.bytes) && m.bytes >= 0 && m.bytes <= TAMANHO_MAXIMO))
    erros.push(`${onde}: tamanho acima de 10 MB ou inválido`);
  return erros;
}

function errosEditoriais(p: Obj): string[] {
  const erros: string[] = [];
  for (const c of ["semana_editorial", "pilar", "serie", "formato", "objetivo", "idioma", "canal", "experimento"])
    if (p[c] !== undefined && !opcional(p[c])) erros.push(`${c}: precisa ser texto`);
  if (p.prioridade != null && !["alta", "média", "baixa"].includes(p.prioridade)) erros.push("prioridade inválida");
  if (p.horario_sugerido != null && !ehHora(p.horario_sugerido)) erros.push("horario_sugerido não é HH:MM");
  if (p.revisao !== undefined && !(Number.isInteger(p.revisao) && p.revisao > 0))
    erros.push("revisao precisa ser um número a partir de 1");
  if (p.materiais !== undefined)
    if (!Array.isArray(p.materiais)) erros.push("materiais precisa ser uma lista");
    else p.materiais.forEach((m: unknown, i: number) => erros.push(...errosDeMaterial(m, i)));
  if (p.artigos !== undefined)
    if (!Array.isArray(p.artigos)) erros.push("artigos precisa ser uma lista");
    else
      for (const a of p.artigos)
        if (!["medium", "devto"].includes(a?.canal) || !caminhoSeguro(a?.arquivo) || !a.arquivo.endsWith(".md"))
          erros.push("artigos: canal medium ou devto e arquivo .md dentro do repositório");
  return erros;
}

const diaValido = (d: unknown) => d === null || (typeof d === "string" && ehData(d));
const fontesValidas = (f: unknown) => Array.isArray(f) && f.every((u) => typeof u === "string" && u.startsWith("https://"));

export function versaoDe(p: Obj): "1" | "2.0" | null {
  if (p.contrato === undefined) return "1";
  return p.contrato === CONTRATO_ATUAL ? "2.0" : null;
}

export function validarPauta(p: any): string[] {
  if (!p || typeof p !== "object" || Array.isArray(p)) return ["a raiz não é um objeto"];
  const versao = versaoDe(p);
  if (!versao) return [`versão de contrato desconhecida: ${String(p.contrato).slice(0, 20)}`];
  const aceitos: string[] = [...OBRIGATORIOS_DA_PAUTA, ...(versao === "2.0" ? ["contrato", ...EDITORIAIS] : [])];
  const erros: string[] = [
    ...OBRIGATORIOS_DA_PAUTA.filter((c) => !(c in p)).map((c) => `falta o campo ${c}`),
    ...Object.keys(p)
      .filter((c) => !aceitos.includes(c))
      .map((c) => `campo fora do contrato: ${c.slice(0, 40)}`),
  ];
  if (erros.length) return erros;
  for (const c of ["id", "titulo", "linkedin", "criado_em"]) if (!texto(p[c])) erros.push(`${c}: texto vazio`);
  if (!(CATEGORIAS as readonly string[]).includes(p.categoria)) erros.push("categoria inválida");
  if (!(STATUS_DA_PAUTA as readonly string[]).includes(p.status)) erros.push("status inválido");
  if (!opcional(p.subtipo) || !opcional(p.validacao)) erros.push("subtipo e validacao precisam ser texto ou null");
  if (!diaValido(p.dia_sugerido)) erros.push("dia_sugerido não é uma data real");
  if (!fontesValidas(p.fontes)) erros.push("fontes precisa ser uma lista de endereços https");
  return versao === "2.0" ? [...erros, ...errosEditoriais(p)] : erros;
}

/** Item do banco de ideias ou do planejamento anual. Resultado, aprovação e status não entram. */
export function validarIdeia(i: any, tipo: "ideias" | "planejamento"): string[] {
  if (!i || typeof i !== "object" || Array.isArray(i)) return ["o item não é um objeto"];
  const erros = Object.keys(i)
    .filter((c) => !(CAMPOS_DA_IDEIA as readonly string[]).includes(c))
    .map((c) => `campo fora do contrato: ${c.slice(0, 40)}`);
  if (!texto(i.id)) erros.push("falta o id");
  if (i.tipo_publicacao !== undefined && !["principal", "opcional"].includes(i.tipo_publicacao))
    erros.push("tipo_publicacao precisa ser principal ou opcional");
  if (!texto(i.titulo)) erros.push("falta o título");
  if (i.fontes !== undefined && !fontesValidas(i.fontes)) erros.push("fontes precisa ser uma lista de endereços https");
  if (i.dia_sugerido != null && !diaValido(i.dia_sugerido)) erros.push("dia_sugerido não é uma data real");
  if (tipo === "planejamento" && !i.dia_sugerido) erros.push("o planejamento precisa de dia_sugerido");
  return [...erros, ...errosEditoriais(i)];
}
