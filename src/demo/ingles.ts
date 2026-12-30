import tabela from "./ingles.tsv";

/**
 * Versão em inglês da demonstração. A tela e os dados internos continuam em português; aqui se traduz o que aparece.
 * ingles.tsv tem uma linha por texto: português, tabulação, inglês. # é um número ou data, {} é um pedaço traduzido à parte.
 * Linha sem tabulação é nome próprio ou palavra igual nas duas línguas.
 */
const NUM = /\d+(?:[.,:/]\d+)*/g;
const MES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const exato = new Map<string, string>();
const conhecidos = new Set<string>();
const moldes: { re: RegExp; en: string; peso: number }[] = [];
export const semTraducao = new Set<string>();

const semNumero = (s: string) => s.replace(NUM, "#");
function numero(n: string) {
  const d = n.match(/^(\d{2})\/(\d{2})(?:\/(\d{4}))?$/);
  if (d && +d[2] <= 12) return `${+d[1]} ${MES[+d[2] - 1]}${d[3] ? ` ${d[3]}` : ""}`;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(n) || /^\d+,\d+$/.test(n)) return n.replace(/[.,]/g, (c) => (c === "." ? "," : "."));
  return n;
}
const poeNumeros = (en: string, ns: string[]) => {
  let i = 0;
  return en.replace(/#/g, () => numero(ns[i++] ?? ""));
};
const escapa = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

for (const linha of tabela.split("\n")) {
  if (!linha) continue;
  const [pt, en = pt] = linha.split("\t");
  conhecidos.add(semNumero(en));
  if (!pt.includes("{}")) exato.set(semNumero(pt), pt === en ? pt : en);
  else {
    // cada # vira um grupo numérico e cada {} um grupo livre
    const re = new RegExp(`^${escapa(pt).replace(/\\\{\\\}|#/g, (x) => (x === "#" ? "(\\d+(?:[.,:/]\\d+)*)" : "(.+?)"))}$`, "s");
    moldes.push({ re, en: `${pt}\t${en}`, peso: pt.replace(/\{\}|#/g, "").length });
  }
}
moldes.sort((a, b) => b.peso - a.peso);

function tentar(s: string, nivel = 0): string | null {
  const e = exato.get(semNumero(s));
  if (e !== undefined) return e.includes("#") ? poeNumeros(e, s.match(NUM) ?? []) : e;
  if (!/\p{L}/u.test(s)) return s.replace(NUM, numero);
  if (nivel < 6)
    for (const m of moldes) {
      const r = s.match(m.re);
      if (!r) continue;
      const [pt, en] = m.en.split("\t");
      const tipos = pt.match(/\{\}|#/g)!;
      const livres: string[] = [],
        nums: string[] = [];
      let ok = true;
      tipos.forEach((t, i) => {
        if (t === "#") return nums.push(r[i + 1]);
        const x = tentar(r[i + 1], nivel + 1);
        if (x === null) ok = false;
        livres.push(x ?? "");
      });
      if (ok) return poeNumeros(en, nums).replace(/\{\}/g, () => livres.shift()!);
    }
  if (nivel < 4)
    for (const sep of [" · ", ", "]) {
      const p = s.split(sep);
      if (p.length < 2) continue;
      const t = p.map((x) => tentar(x, nivel + 1));
      if (t.every((x) => x !== null)) return t.join(sep);
    }
  return conhecidos.has(semNumero(s)) ? s : null;
}

/** Guarda o que já está em inglês, para não procurar de novo nem acusar falta. */
export const jaEmIngles = (s: string) => void conhecidos.add(semNumero(s.trim().replace(/\s+/g, " ")));

export function traduzir(s: string): string {
  const limpo = s.trim().replace(/\s+/g, " ");
  if (!limpo) return s;
  const t = tentar(limpo);
  if (t === null) {
    semTraducao.add(limpo);
    return s;
  }
  if (t === limpo) return s;
  jaEmIngles(t);
  return s.match(/^\s*/)![0] + t + s.match(/\s*$/)![0];
}

const ATRIBUTOS = ["placeholder", "aria-label", "title", "alt"];
const PULA = "script,style,textarea,.eu";
const feitos = new WeakMap<Node, string>();

function texto(n: Text) {
  const p = n.parentElement;
  if (!p || feitos.get(n) === n.data || p.closest(PULA)) return;
  // sem value, o texto da opção É o valor que o painel grava: preserva antes de traduzir
  if (p instanceof HTMLOptionElement && !p.hasAttribute("value")) p.value = p.text;
  const t = traduzir(n.data);
  feitos.set(n, t);
  if (t !== n.data) n.data = t;
}
const atributosFeitos = new WeakMap<Element, Record<string, string>>();
function atributos(e: Element) {
  const antes = atributosFeitos.get(e) ?? {};
  atributosFeitos.set(e, antes);
  for (const a of ATRIBUTOS) {
    const v = e.getAttribute(a);
    if (!v || antes[a] === v) continue;
    const t = (antes[a] = traduzir(v));
    if (t !== v) e.setAttribute(a, t);
  }
}
function ramo(raiz: Node) {
  if (raiz instanceof Text) return texto(raiz);
  if (!(raiz instanceof Element)) return;
  atributos(raiz);
  raiz.querySelectorAll(ATRIBUTOS.map((a) => `[${a}]`).join()).forEach(atributos);
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) texto(w.currentNode as Text);
}

export function ligarIngles() {
  ramo(document.body);
  new MutationObserver((l) => {
    for (const m of l) {
      if (m.type === "attributes") atributos(m.target as Element);
      else if (m.type === "characterData") texto(m.target as Text);
      else m.addedNodes.forEach(ramo);
    }
  }).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATRIBUTOS,
  });
}

/** Campos escritos por pessoas ou agentes. Os outros são chaves internas e ficam como estão. */
const LIVRES = new Set([
  "titulo",
  "resumo",
  "porque",
  "fonte",
  "acao",
  "org",
  "nome",
  "texto",
  "linkedin",
  "motivo",
  "falta",
  "detalhe",
  "resposta_texto",
  "cargo",
  "empresa",
  "summary",
  "artista",
  "nota",
]);
export function traduzirDados<T>(x: T, campo = ""): T {
  if (Array.isArray(x)) return x.map((y) => traduzirDados(y, campo)) as T;
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, traduzirDados(v, k)])) as T;
  if (typeof x !== "string" || !LIVRES.has(campo) || !x) return x;
  const tag = campo === "summary" || campo === "titulo" ? (x.match(/^\[[^\]]+\] (?!às)/)?.[0] ?? "") : "";
  const t = traduzir(x.slice(tag.length));
  if (x.includes("\n\n")) {
    // devolve a quebra de parágrafo depois da primeira ou segunda frase
    const cortes = t.split(/(?<=[.!?]) (?=[A-Z[])/);
    return `${cortes[0]}\n\n${cortes.slice(1).join(" ")}` as T;
  }
  return (tag + t) as T;
}
