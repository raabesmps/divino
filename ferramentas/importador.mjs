// src/importador/cli.ts
import { lstatSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// src/core/datas.ts
var iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
var ehData = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !isNaN(Date.parse(`${s}T12:00:00`)) && iso(/* @__PURE__ */ new Date(`${s}T12:00:00`)) === s;
var ehHora = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s ?? "");

// src/core/contrato.ts
var CONTRATO_ATUAL = "2.0";
var CATEGORIAS = ["novidade", "mini-aula", "artigo", "projeto", "espontânea"];
var STATUS_DA_PAUTA = ["aguardando_aprovacao", "aprovada", "rejeitada", "publicada"];
var OBRIGATORIOS_DA_PAUTA = [
  "id",
  "criado_em",
  "categoria",
  "subtipo",
  "dia_sugerido",
  "titulo",
  "linkedin",
  "fontes",
  "validacao",
  "status"
];
var EDITORIAIS = [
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
  "revisao"
];
var CAMPOS_DA_IDEIA = [
  "id",
  "titulo",
  "resumo",
  "categoria",
  "dia_sugerido",
  "fontes",
  ...EDITORIAIS.filter((c) => c !== "artigos" && c !== "materiais" && c !== "revisao")
];
var TIPOS_DE_MATERIAL = ["capa", "gif", "diagrama", "imagem", "video", "documento"];
var EXTENSOES = ["png", "jpg", "jpeg", "gif", "webp", "mp4", "pdf", "md"];
var TAMANHO_MAXIMO = 10 * 1024 * 1024;
var texto = (v) => typeof v === "string" && v.trim() !== "";
var opcional = (v) => v === null || typeof v === "string";
var caminhoSeguro = (c) => typeof c === "string" && /^[\w][\w .\/-]{0,200}$/.test(c) && !c.split("/").includes("..") && !c.includes("//");
function errosDeMaterial(m, i) {
  const onde = `materiais[${i}]`;
  if (!m || typeof m !== "object") return [`${onde}: não é objeto`];
  const erros = [];
  const extra = Object.keys(m).filter((k) => !["nome", "tipo", "idioma", "versao", "arquivo", "alt", "bytes"].includes(k));
  if (extra.length) erros.push(`${onde}: campo fora do contrato (${extra.join(", ")})`);
  if (!texto(m.nome)) erros.push(`${onde}: falta o nome`);
  if (!TIPOS_DE_MATERIAL.includes(m.tipo)) erros.push(`${onde}: tipo inválido`);
  if (m.arquivo) {
    const ext = String(m.arquivo).split(".").pop().toLowerCase();
    if (!caminhoSeguro(m.arquivo)) erros.push(`${onde}: o arquivo precisa ser um caminho dentro do repositório`);
    else if (!EXTENSOES.includes(ext)) erros.push(`${onde}: formato .${ext} não aceito`);
  }
  if (m.bytes !== void 0 && !(Number.isInteger(m.bytes) && m.bytes >= 0 && m.bytes <= TAMANHO_MAXIMO))
    erros.push(`${onde}: tamanho acima de 10 MB ou inválido`);
  return erros;
}
function errosEditoriais(p) {
  const erros = [];
  for (const c of ["semana_editorial", "pilar", "serie", "formato", "objetivo", "idioma", "canal", "experimento"])
    if (p[c] !== void 0 && !opcional(p[c])) erros.push(`${c}: precisa ser texto`);
  if (p.prioridade != null && !["alta", "média", "baixa"].includes(p.prioridade)) erros.push("prioridade inválida");
  if (p.horario_sugerido != null && !ehHora(p.horario_sugerido)) erros.push("horario_sugerido não é HH:MM");
  if (p.revisao !== void 0 && !(Number.isInteger(p.revisao) && p.revisao > 0))
    erros.push("revisao precisa ser um número a partir de 1");
  if (p.materiais !== void 0)
    if (!Array.isArray(p.materiais)) erros.push("materiais precisa ser uma lista");
    else p.materiais.forEach((m, i) => erros.push(...errosDeMaterial(m, i)));
  if (p.artigos !== void 0) {
    if (!Array.isArray(p.artigos)) erros.push("artigos precisa ser uma lista");
    else
      for (const a of p.artigos)
        if (!["medium", "devto"].includes(a?.canal) || !caminhoSeguro(a?.arquivo) || !a.arquivo.endsWith(".md"))
          erros.push("artigos: canal medium ou devto e arquivo .md dentro do repositório");
  }
  return erros;
}
var diaValido = (d) => d === null || typeof d === "string" && ehData(d);
var fontesValidas = (f) => Array.isArray(f) && f.every((u) => typeof u === "string" && u.startsWith("https://"));
function versaoDe(p) {
  if (p.contrato === void 0) return "1";
  return p.contrato === CONTRATO_ATUAL ? "2.0" : null;
}
function validarPauta(p) {
  if (!p || typeof p !== "object" || Array.isArray(p)) return ["a raiz não é um objeto"];
  const versao = versaoDe(p);
  if (!versao) return [`versão de contrato desconhecida: ${String(p.contrato).slice(0, 20)}`];
  const aceitos = [...OBRIGATORIOS_DA_PAUTA, ...versao === "2.0" ? ["contrato", ...EDITORIAIS] : []];
  const erros = [
    ...OBRIGATORIOS_DA_PAUTA.filter((c) => !(c in p)).map((c) => `falta o campo ${c}`),
    ...Object.keys(p).filter((c) => !aceitos.includes(c)).map((c) => `campo fora do contrato: ${c.slice(0, 40)}`)
  ];
  if (erros.length) return erros;
  for (const c of ["id", "titulo", "linkedin", "criado_em"]) if (!texto(p[c])) erros.push(`${c}: texto vazio`);
  if (!CATEGORIAS.includes(p.categoria)) erros.push("categoria inválida");
  if (!STATUS_DA_PAUTA.includes(p.status)) erros.push("status inválido");
  if (!opcional(p.subtipo) || !opcional(p.validacao)) erros.push("subtipo e validacao precisam ser texto ou null");
  if (!diaValido(p.dia_sugerido)) erros.push("dia_sugerido não é uma data real");
  if (!fontesValidas(p.fontes)) erros.push("fontes precisa ser uma lista de endereços https");
  return versao === "2.0" ? [...erros, ...errosEditoriais(p)] : erros;
}
function validarIdeia(i, tipo) {
  if (!i || typeof i !== "object" || Array.isArray(i)) return ["o item não é um objeto"];
  const erros = Object.keys(i).filter((c) => !CAMPOS_DA_IDEIA.includes(c)).map((c) => `campo fora do contrato: ${c.slice(0, 40)}`);
  if (!texto(i.id)) erros.push("falta o id");
  if (!texto(i.titulo)) erros.push("falta o título");
  if (i.fontes !== void 0 && !fontesValidas(i.fontes)) erros.push("fontes precisa ser uma lista de endereços https");
  if (i.dia_sugerido != null && !diaValido(i.dia_sugerido)) erros.push("dia_sugerido não é uma data real");
  if (tipo === "planejamento" && !i.dia_sugerido) erros.push("o planejamento precisa de dia_sugerido");
  return [...erros, ...errosEditoriais(i)];
}

// src/core/sha256.ts
var K = [];
var H0 = [];
var fracao = (x) => (x - Math.floor(x)) * 2 ** 32 >>> 0;
for (let n = 2; K.length < 64; n++) {
  let primo = true;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) primo = false;
  if (!primo) continue;
  if (H0.length < 8) H0.push(fracao(Math.sqrt(n)));
  K.push(fracao(Math.cbrt(n)));
}
var gira = (x, n) => x >>> n | x << 32 - n;
function sha256(texto2) {
  const dados = new TextEncoder().encode(texto2);
  const blocos = new Uint8Array(Math.ceil((dados.length + 9) / 64) * 64);
  blocos.set(dados);
  blocos[dados.length] = 128;
  const v = new DataView(blocos.buffer);
  v.setUint32(blocos.length - 8, Math.floor(dados.length / 2 ** 29));
  v.setUint32(blocos.length - 4, dados.length << 3 >>> 0);
  const h = [...H0];
  const w = new Array(64).fill(0);
  for (let o = 0; o < blocos.length; o += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = v.getUint32(o + i * 4);
      else {
        const a2 = w[i - 15];
        const b2 = w[i - 2];
        const s0 = gira(a2, 7) ^ gira(a2, 18) ^ a2 >>> 3;
        const s1 = gira(b2, 17) ^ gira(b2, 19) ^ b2 >>> 10;
        w[i] = w[i - 16] + s0 + w[i - 7] + s1 >>> 0;
      }
    }
    let [a, b, c, d, e, f, g, z] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = z + (gira(e, 6) ^ gira(e, 11) ^ gira(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] >>> 0;
      const t2 = (gira(a, 2) ^ gira(a, 13) ^ gira(a, 22)) + (a & b ^ a & c ^ b & c) >>> 0;
      [z, g, f, e, d, c, b, a] = [g, f, e, d + t1 >>> 0, c, b, a, t1 + t2 >>> 0];
    }
    [a, b, c, d, e, f, g, z].forEach((x, i) => h[i] = h[i] + x >>> 0);
  }
  return h.map((x) => x.toString(16).padStart(8, "0")).join("");
}

// src/core/texto.ts
var normalizar = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// src/core/importacao.ts
var COLECOES = ["topicos", "ideias", "rascunhos"];
var PALAVRAS_DE_LIVRO = ["livro", "goodreads", "romantasia", "romance", "best-seller"];
var slug = (s) => s.normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
var idNoPainel = (origem) => `muse-${slug(origem)}`.slice(0, 80).replace(/-+$/, "");
var chaveDeTitulo = (t) => normalizar(String(t ?? "")).replace(/\s+/g, " ").trim();
function lerArtigo(arquivo) {
  const linhas = arquivo.texto.split(/\r?\n/);
  let titulo = "";
  if (linhas[0]?.startsWith("# ")) titulo = linhas.shift().slice(2).trim();
  return { titulo, corpo: linhas.join("\n").trim() };
}
function artigosDa(p, arquivos2, avisos) {
  const achados = {};
  if (p.categoria !== "artigo") return achados;
  for (const canal of ["medium", "devto"]) {
    const indicado = (p.artigos ?? []).find((a) => a.canal === canal)?.arquivo;
    const opcoes = arquivos2.filter(
      (a) => indicado ? a.caminho === indicado : !!p.dia_sugerido && a.caminho.startsWith(`artigos/${p.dia_sugerido}-`) && a.caminho.endsWith(`-${canal}.md`)
    );
    if (opcoes.length !== 1) avisos.push(`${p.id}: artigo ${canal} ${opcoes.length ? "ambíguo" : "não encontrado"}`);
    else if (opcoes[0].texto.length > 2e5) avisos.push(`${p.id}: artigo ${canal} grande demais`);
    else achados[canal] = opcoes[0];
  }
  return achados;
}
function documentoDaPauta(p, caminho, artigos, hoje2) {
  const arquivo = caminho.split("/").pop();
  const fontes = p.fontes;
  const url = fontes[0] ?? "";
  const fonte = url ? url.split("/")[2].replace(/^www\./, "") : "Muse";
  const datas = [...String(p.validacao ?? "").matchAll(/(\d{2})\/(\d{2})\/(\d{4})/g)].map((m) => `${m[3]}-${m[2]}-${m[1]}`).sort();
  const publicado = ["novidade", "artigo"].includes(p.categoria) ? datas.at(-1) ?? "" : "";
  const origem = { muse_id: p.id, muse_arquivo: arquivo, muse_criado_em: p.criado_em };
  const editoriais = Object.fromEntries(
    Object.entries({
      pilar: p.pilar,
      serie: p.serie,
      formato: p.formato,
      objetivo: p.objetivo,
      prioridade: p.prioridade,
      hora_planejada: p.horario_sugerido,
      idioma: p.idioma,
      canal: p.canal,
      experimento: p.experimento,
      semana_editorial: p.semana_editorial
    }).filter(([, v]) => v)
  );
  const base = {
    semana: hoje2,
    criado: hoje2,
    status: "novo",
    titulo: p.titulo,
    dia_sugerido: p.dia_sugerido ?? "",
    ...origem,
    ...editoriais
  };
  const livro = PALAVRAS_DE_LIVRO.some((w) => `${p.titulo} ${p.linkedin}`.toLowerCase().includes(w));
  if (p.categoria === "espontânea")
    return {
      colecao: "rascunhos",
      doc: {
        semana: hoje2,
        categoria: "espontânea",
        subtipo: p.subtipo ?? "",
        titulo: p.titulo,
        linkedin: p.linkedin,
        linkedin_original: p.linkedin,
        primeiro_comentario: fontes.join("\n"),
        medium: "",
        medium_titulo: "",
        medium_status: "",
        medium_url: "",
        devto: "",
        devto_titulo: "",
        devto_tags: "",
        devto_status: "",
        devto_url: "",
        dia_sugerido: p.dia_sugerido ?? "",
        validacao: p.validacao ?? "",
        demo: "",
        status: "rascunho",
        url_publicado: "",
        criado: hoje2,
        ...origem,
        ...editoriais
      }
    };
  const ideia = { fonte, url, resumo: p.linkedin, porque: p.validacao ?? "" };
  if (livro) return { colecao: "ideias", doc: { ...base, tipo: "livros", publicado, gancho: "", ...ideia } };
  if (p.categoria === "projeto")
    return { colecao: "ideias", doc: { ...base, tipo: "repertorio", publicado: "", gancho: "", ...ideia } };
  const doc = { ...base, categoria: `Muse · ${p.categoria}`, publicado, ...ideia };
  for (const [canal, a] of Object.entries(artigos)) {
    const { titulo, corpo } = lerArtigo(a);
    doc[`${canal}_titulo`] = titulo;
    doc[canal] = corpo;
  }
  return { colecao: "topicos", doc };
}
var DO_CONTEUDO = ["titulo", "linkedin", "resumo", "medium_titulo", "medium", "devto_titulo", "devto"];
var DO_PLANEJAMENTO = [
  "validacao",
  "porque",
  "url",
  "primeiro_comentario",
  "pilar",
  "serie",
  "formato",
  "objetivo",
  "prioridade",
  "idioma",
  "canal",
  "experimento",
  "categoria",
  "dia_sugerido",
  "hora_planejada"
];
var camposDoGithub = (doc) => Object.fromEntries([...DO_CONTEUDO, ...DO_PLANEJAMENTO].filter((c) => c in doc).map((c) => [c, doc[c] ?? ""]));
function diferencas(atual, novo, importado) {
  const campos = importado ? [...DO_CONTEUDO, ...DO_PLANEJAMENTO] : DO_CONTEUDO;
  return campos.filter((c) => c in novo || importado && c in importado).filter((c) => importado || atual[c] !== void 0).flatMap((campo) => {
    const doPainel = campo === "linkedin" ? atual.linkedin_original ?? atual.linkedin : atual[campo];
    const antes = importado ? importado[campo] : doPainel;
    return String(antes ?? "") === String(novo[campo] ?? "") ? [] : [{ campo, painel: String(atual[campo] ?? ""), github: String(novo[campo] ?? "") }];
  });
}
function pendenciasDa(p, arquivos2, artigos) {
  const declaradas = (p.materiais ?? []).map((m) => ({
    nome: m.nome,
    tipo: m.tipo,
    idioma: m.idioma ?? "",
    versao: m.versao ?? 1,
    arquivo: m.arquivo ?? "",
    alt: m.alt ?? ""
  }));
  const briefing = !declaradas.length && p.dia_sugerido && ["mini-aula", "artigo"].includes(p.categoria) ? arquivos2.filter((a) => a.caminho.startsWith(`artigos/${p.dia_sugerido}-`) && /-briefing-[\w-]+\.md$/.test(a.caminho)).filter((a) => !Object.values(artigos).includes(a)).map((a) => ({ nome: "Briefing visual", tipo: "documento", idioma: "", versao: 1, arquivo: a.caminho, alt: "" })) : [];
  return [...declaradas, ...briefing];
}
function planejarImportacao({ arquivos: arquivos2, commit: commit2, existentes, hoje: hoje2, agora: agora2 }) {
  const plano2 = {
    gravar: [],
    novos: [],
    repetidos: [],
    atualizados: [],
    invalidos: [],
    ignorados: [],
    avisos: [],
    pendencias: [],
    resumo: {}
  };
  const vistos = /* @__PURE__ */ new Map();
  const titulos = new Set(existentes.ideias.map((i) => chaveDeTitulo(i.titulo)).filter(Boolean));
  const registros = new Map(existentes.importados.map((r) => [r.id, r]));
  const ocupado = (id) => {
    for (const c of COLECOES) {
      const doc = existentes[c].find((d) => d.id === id);
      if (doc) return { colecao: c, doc };
    }
    return null;
  };
  function tratar(origem, arquivo, versao, hash, colecao, doc, materiais) {
    const id = idNoPainel(origem.id);
    if (vistos.has(id)) {
      plano2.invalidos.push({ arquivo, erros: [`o id colide com o de ${vistos.get(id)}`] });
      return;
    }
    vistos.set(id, arquivo);
    const resumo = { id, origem_id: origem.id, arquivo, titulo: doc.titulo, colecao, dia_sugerido: doc.dia_sugerido ?? "" };
    const registro = (resultado, onde) => ({
      colecao: "importados",
      id,
      doc: {
        origem_id: origem.id,
        arquivo,
        contrato: versao,
        commit: commit2,
        hash,
        importado_em: agora2,
        resultado,
        colecao: onde,
        materiais,
        campos: camposDoGithub(doc)
      }
    });
    const antes = registros.get(id);
    const lugar = ocupado(id);
    if (materiais.length && antes?.hash !== hash) plano2.pendencias.push({ ...resumo, materiais });
    if (antes?.hash === hash) {
      plano2.repetidos.push(resumo);
      return;
    }
    if (antes && !lugar) {
      plano2.repetidos.push(resumo);
      return;
    }
    if (lugar) {
      const campos = diferencas(lugar.doc, doc, antes?.campos);
      if (!campos.length) {
        plano2.repetidos.push(resumo);
        plano2.gravar.push(registro(antes ? "mudou_fora_do_texto" : "ja_existia", lugar.colecao));
        return;
      }
      const conflito = {
        doc_id: id,
        colecao: lugar.colecao,
        arquivo,
        commit: commit2,
        hash,
        campos,
        do_github: camposDoGithub(doc),
        status: "aberto",
        criado_em: agora2
      };
      plano2.atualizados.push({ ...resumo, colecao: lugar.colecao, campos });
      plano2.gravar.push({ colecao: "conflitos", id, doc: conflito });
      return;
    }
    plano2.novos.push(resumo);
    plano2.gravar.push({ colecao, id, doc }, registro("criado", colecao));
  }
  const ordenados = [...arquivos2].sort((a, b) => a.caminho < b.caminho ? -1 : a.caminho > b.caminho ? 1 : 0);
  for (const a of ordenados) {
    const pasta = /^(pautas|banco|planejamento)\/[^/]+\.json$/.exec(a.caminho)?.[1];
    if (!pasta) continue;
    if (!caminhoSeguro(a.caminho.normalize("NFD").replace(/[̀-ͯ]/g, ""))) {
      plano2.invalidos.push({ arquivo: a.caminho, erros: ["nome de arquivo não aceito"] });
      continue;
    }
    let dados;
    try {
      dados = JSON.parse(a.texto);
    } catch {
      plano2.invalidos.push({ arquivo: a.caminho, erros: ["JSON inválido"] });
      continue;
    }
    if (pasta === "pautas") {
      const erros = validarPauta(dados);
      if (erros.length) plano2.invalidos.push({ arquivo: a.caminho, erros: erros.slice(0, 5) });
      else if (dados.status !== "aguardando_aprovacao")
        plano2.ignorados.push({ arquivo: a.caminho, motivo: `status ${dados.status}` });
      else {
        const artigos = artigosDa(dados, arquivos2, plano2.avisos);
        const { colecao, doc } = documentoDaPauta(dados, a.caminho, artigos, hoje2);
        if (colecao === "rascunhos")
          doc.opcao = 1 + [...existentes.rascunhos, ...plano2.gravar.filter((g) => g.colecao === "rascunhos").map((g) => g.doc)].filter(
            (r) => r.categoria === "espontânea" && r.dia_sugerido === doc.dia_sugerido
          ).length;
        const hash = sha256([a.texto, ...Object.values(artigos).map((x) => x.texto)].join("\0"));
        tratar(dados, a.caminho, versaoDe(dados), hash, colecao, doc, pendenciasDa(dados, arquivos2, artigos));
      }
      continue;
    }
    const tipo = pasta === "banco" ? "ideias" : "planejamento";
    if (dados?.contrato !== CONTRATO_ATUAL || dados.tipo !== tipo || !Array.isArray(dados.itens)) {
      plano2.invalidos.push({ arquivo: a.caminho, erros: [`esperado contrato ${CONTRATO_ATUAL}, tipo ${tipo} e lista itens`] });
      continue;
    }
    dados.itens.forEach((i, n) => {
      const erros = validarIdeia(i, tipo);
      if (erros.length) {
        plano2.invalidos.push({ arquivo: `${a.caminho}#${n + 1}`, erros: erros.slice(0, 5) });
        return;
      }
      const id = idNoPainel(i.id);
      if (!registros.has(id) && !ocupado(id) && titulos.has(chaveDeTitulo(i.titulo))) {
        plano2.repetidos.push({ id, origem_id: i.id, arquivo: a.caminho, titulo: i.titulo, colecao: "ideias" });
        return;
      }
      titulos.add(chaveDeTitulo(i.titulo));
      const { id: codigo, horario_sugerido, fontes, resumo = "", ...campos } = i;
      const doc = {
        ...campos,
        codigo,
        resumo,
        url: fontes?.[0] ?? "",
        fonte: "Muse",
        tipo: "mercado",
        etapa: "ideia",
        status: "novo",
        criado: hoje2,
        semana: hoje2,
        ...horario_sugerido ? { hora_planejada: horario_sugerido } : {}
      };
      tratar(i, a.caminho, CONTRATO_ATUAL, sha256(JSON.stringify(i)), "ideias", doc, []);
    });
  }
  for (const g of plano2.gravar) {
    const x = (existentes.externos ?? []).find(
      (e) => e.data === g.doc.dia_sugerido && (!g.doc.hora_planejada || e.hora === g.doc.hora_planejada)
    );
    if (x && g.colecao !== "importados") plano2.avisos.push(`${g.id}: já há um agendamento fora do painel em ${x.data} ${x.hora}`);
  }
  for (const m of arquivos2)
    if (m.caminho.startsWith("materiais/") && !EXTENSOES.includes(m.caminho.split(".").pop().toLowerCase()))
      plano2.avisos.push(`${m.caminho}: formato não aceito`);
  plano2.resumo = {
    commit: commit2,
    quando: agora2,
    novos: plano2.novos.length,
    repetidos: plano2.repetidos.length,
    atualizados: plano2.atualizados.length,
    invalidos: plano2.invalidos.length,
    ignorados: plano2.ignorados.length,
    pendencias: plano2.pendencias.length,
    avisos: plano2.avisos.slice(0, 30),
    erros: plano2.invalidos.slice(0, 20)
  };
  return plano2;
}

// src/importador/cli.ts
var [raiz, painel, saida, commit] = process.argv.slice(2);
if (!raiz || !painel || !saida || !commit) {
  console.error("uso: node importador.mjs <clone> <painel.json> <plano.json> <commit>");
  process.exit(2);
}
var arquivos = [];
for (const pasta of ["pautas", "banco", "planejamento", "artigos", "materiais"]) {
  let nomes = [];
  try {
    if (lstatSync(join(raiz, pasta)).isDirectory()) nomes = readdirSync(join(raiz, pasta));
  } catch {
    continue;
  }
  for (const nome of nomes.sort()) {
    const info = lstatSync(join(raiz, pasta, nome));
    if (!info.isFile()) continue;
    const texto2 = /\.(json|md)$/.test(nome) && info.size <= 5e5 ? readFileSync(join(raiz, pasta, nome), "utf8") : "";
    arquivos.push({ caminho: `${pasta}/${nome}`, texto: texto2 });
  }
}
var agora = /* @__PURE__ */ new Date();
var hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
var vazio = { topicos: [], ideias: [], rascunhos: [], importados: [], externos: [] };
var plano = planejarImportacao({
  arquivos,
  commit,
  existentes: { ...vazio, ...JSON.parse(readFileSync(painel, "utf8")) },
  hoje,
  agora: agora.toISOString()
});
writeFileSync(saida, JSON.stringify(plano, null, 1));
console.log(JSON.stringify(plano.resumo));
