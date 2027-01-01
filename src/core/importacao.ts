/**
 * Importador das pautas. Determinístico: os mesmos arquivos e o mesmo painel dão o mesmo plano.
 * Só calcula o que gravar. Nunca aprova, agenda, publica, apaga nem sobrescreve; conteúdo que mudou
 * no GitHub vira conflito para uma pessoa decidir. Texto dos arquivos é dado, nunca instrução.
 */
import { CONTRATO_ATUAL, EXTENSOES, caminhoSeguro, validarIdeia, validarPauta, versaoDe } from "./contrato";
import { sha256 } from "./sha256";
import { normalizar } from "./texto";

type Obj = Record<string, any>;

export interface Arquivo {
  caminho: string;
  texto: string;
}
export interface Existentes {
  topicos: Obj[];
  ideias: Obj[];
  rascunhos: Obj[];
  importados: Obj[];
  conflitos?: Obj[];
  /** Agendamentos vistos no Zernio sem post no painel (config/zernio_agendados). */
  externos?: Obj[];
  /** Vínculos e substituições do planejamento (config/reconciliacao_importacao). */
  reconciliacao?: Reconciliacao | null;
}
export interface Reconciliacao {
  /** id do planejamento → id da pauta que já cobre aquela posição. */
  vinculos?: Record<string, string>;
  /** id do planejamento → por que a posição foi substituída. Fica no histórico, não vira item. */
  substituidos?: Record<string, string>;
}
export interface Entrada {
  arquivos: Arquivo[];
  commit: string;
  existentes: Existentes;
  hoje: string;
  agora: string;
}
export interface GravacaoDaImportacao {
  colecao: string;
  id: string;
  doc: Obj;
}
export interface PlanoDeImportacao {
  /** Na ordem de gravar: o conteúdo antes do registro, para uma falha no meio poder recomeçar. */
  gravar: GravacaoDaImportacao[];
  novos: Obj[];
  repetidos: Obj[];
  atualizados: Obj[];
  /** Planejamento coberto por uma pauta que já existe. */
  vinculados: Obj[];
  /** Planejamento que saiu da operação e fica só no histórico. */
  substituidos: Obj[];
  colisoes: Obj[];
  invalidos: { arquivo: string; erros: string[] }[];
  ignorados: { arquivo: string; motivo: string }[];
  avisos: string[];
  pendencias: Obj[];
  resumo: Obj;
}

const COLECOES = ["topicos", "ideias", "rascunhos"] as const;
const PALAVRAS_DE_LIVRO = ["livro", "goodreads", "romantasia", "romance", "best-seller"];

const semId = ({ id: _, ...x }: Obj) => x;
const slug = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[^\x00-\x7f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
export const idNoPainel = (origem: string) => `muse-${slug(origem)}`.slice(0, 80).replace(/-+$/, "");
const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
/** Distância em que um horário planejado é considerado perto de um agendamento real. */
const PERTO_MIN = 60;
/** Só o rótulo exato que o Muse escreve no começo do resumo; é metadado, não decide nada. */
const tipoNoResumo = (r: string) => /^Tipo: (Principal|Opcional)\./.exec(r)?.[1]?.toLowerCase() ?? "";

/** Junta o manifesto novo com o que já foi conferido: só o que mudou precisa de nova conferência. */
export function juntarMateriais(antes: Obj[] = [], novos: Obj[] = []) {
  const chave = (m: Obj) => m.arquivo || [m.nome, m.tipo, m.idioma].join("|");
  const velhos = new Map(antes.map((m) => [chave(m), m]));
  return novos.map((m) => {
    const v = velhos.get(chave(m));
    if (!v) return m;
    if (v.marca === m.marca)
      return { ...m, ...(v.anexado_em ? { anexado_em: v.anexado_em } : {}), ...(v.reconferir ? { reconferir: true } : {}) };
    return { ...m, reconferir: true };
  });
}

function lerArtigo(arquivo: Arquivo) {
  const linhas = arquivo.texto.split(/\r?\n/);
  let titulo = "";
  if (linhas[0]?.startsWith("# ")) titulo = linhas.shift()!.slice(2).trim();
  return { titulo, corpo: linhas.join("\n").trim() };
}

/** Acha o texto de cada canal: o apontado pela pauta (v2) ou o de mesmo dia no nome (v1). */
function artigosDa(p: Obj, arquivos: Arquivo[], avisos: string[]) {
  const achados: Record<string, Arquivo> = {};
  if (p.categoria !== "artigo") return achados;
  for (const canal of ["medium", "devto"]) {
    const indicado = (p.artigos ?? []).find((a: Obj) => a.canal === canal)?.arquivo;
    const opcoes = arquivos.filter((a) =>
      indicado
        ? a.caminho === indicado
        : !!p.dia_sugerido && a.caminho.startsWith(`artigos/${p.dia_sugerido}-`) && a.caminho.endsWith(`-${canal}.md`),
    );
    if (opcoes.length !== 1) avisos.push(`${p.id}: artigo ${canal} ${opcoes.length ? "ambíguo" : "não encontrado"}`);
    else if (opcoes[0]!.texto.length > 200_000) avisos.push(`${p.id}: artigo ${canal} grande demais`);
    else achados[canal] = opcoes[0]!;
  }
  return achados;
}

/** O documento que a pauta vira. A versão 1 sai igual ao que o importador anterior gravava. */
export function documentoDaPauta(p: Obj, caminho: string, artigos: Record<string, Arquivo>, hoje: string) {
  const arquivo = caminho.split("/").pop()!;
  const fontes: string[] = p.fontes;
  const url = fontes[0] ?? "";
  const fonte = url ? url.split("/")[2]!.replace(/^www\./, "") : "Muse";
  const datas = [...String(p.validacao ?? "").matchAll(/(\d{2})\/(\d{2})\/(\d{4})/g)]
    .map((m) => `${m[3]}-${m[2]}-${m[1]}`)
    .sort();
  const publicado = ["novidade", "artigo"].includes(p.categoria) ? (datas.at(-1) ?? "") : "";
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
      semana_editorial: p.semana_editorial,
    }).filter(([, v]) => v),
  );
  const base = {
    semana: hoje,
    criado: hoje,
    status: "novo",
    titulo: p.titulo,
    dia_sugerido: p.dia_sugerido ?? "",
    ...origem,
    ...editoriais,
  };
  const livro = PALAVRAS_DE_LIVRO.some((w) => `${p.titulo} ${p.linkedin}`.toLowerCase().includes(w));
  if (p.categoria === "espontânea")
    return {
      colecao: "rascunhos",
      doc: {
        semana: hoje,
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
        criado: hoje,
        ...origem,
        ...editoriais,
      } as Obj,
    };
  const ideia = { fonte, url, resumo: p.linkedin, porque: p.validacao ?? "" };
  if (livro) return { colecao: "ideias", doc: { ...base, tipo: "livros", publicado, gancho: "", ...ideia } as Obj };
  if (p.categoria === "projeto")
    return { colecao: "ideias", doc: { ...base, tipo: "repertorio", publicado: "", gancho: "", ...ideia } as Obj };
  const doc: Obj = { ...base, categoria: `Muse · ${p.categoria}`, publicado, ...ideia };
  for (const [canal, a] of Object.entries(artigos)) {
    const { titulo, corpo } = lerArtigo(a);
    doc[`${canal}_titulo`] = titulo;
    doc[canal] = corpo;
  }
  return { colecao: "topicos", doc };
}

/** Campos que vêm do GitHub. Só eles podem divergir e só eles uma resolução pode trocar. */
const DO_CONTEUDO = ["titulo", "linkedin", "resumo", "medium_titulo", "medium", "devto_titulo", "devto"] as const;

/** Campos editoriais: só contam quando dá para comparar GitHub com GitHub, pelo registro. */
const DO_PLANEJAMENTO = [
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
  "hora_planejada",
] as const;

export const camposDoGithub = (doc: Obj) =>
  Object.fromEntries([...DO_CONTEUDO, ...DO_PLANEJAMENTO].filter((c) => c in doc).map((c) => [c, doc[c] ?? ""]));

/**
 * O que mudou no GitHub. Com registro, compara com o que veio na última vez; sem registro (importado
 * antes deste importador), compara só o conteúdo com o que está no painel.
 */
export function diferencas(atual: Obj, novo: Obj, importado?: Obj) {
  const campos = importado ? [...DO_CONTEUDO, ...DO_PLANEJAMENTO] : DO_CONTEUDO;
  return (
    campos
      .filter((c) => c in novo || (importado && c in importado))
      // sem registro, campo que o documento do painel nem tem não dá para comparar
      .filter((c) => importado || atual[c] !== undefined)
      .flatMap((campo) => {
        const doPainel = campo === "linkedin" ? (atual.linkedin_original ?? atual.linkedin) : atual[campo];
        const antes = importado ? importado[campo] : doPainel;
        return String(antes ?? "") === String(novo[campo] ?? "")
          ? []
          : [{ campo, painel: String(atual[campo] ?? ""), github: String(novo[campo] ?? "") }];
      })
  );
}

function pendenciasDa(p: Obj, arquivos: Arquivo[], artigos: Record<string, Arquivo>) {
  const declaradas = (p.materiais ?? []).map((m: Obj) => ({
    nome: m.nome,
    tipo: m.tipo,
    idioma: m.idioma ?? "",
    versao: m.versao ?? 1,
    arquivo: m.arquivo ?? "",
    alt: m.alt ?? "",
  }));
  // versão 1 não tem manifesto: o briefing do mesmo dia avisa que há material a anexar à mão
  const briefing =
    !declaradas.length && p.dia_sugerido && ["mini-aula", "artigo"].includes(p.categoria)
      ? arquivos
          .filter((a) => a.caminho.startsWith(`artigos/${p.dia_sugerido}-`) && /-briefing-[\w-]+\.md$/.test(a.caminho))
          .filter((a) => !Object.values(artigos).includes(a))
          .map((a) => ({ nome: "Briefing visual", tipo: "documento", idioma: "", versao: 1, arquivo: a.caminho, alt: "" }))
      : [];
  return [...declaradas, ...briefing].map((m) => ({
    ...m,
    marca: sha256(JSON.stringify([m, arquivos.find((a) => a.caminho === m.arquivo)?.texto ?? ""])),
  }));
}

export function planejarImportacao({ arquivos, commit, existentes, hoje, agora }: Entrada): PlanoDeImportacao {
  const plano: PlanoDeImportacao = {
    gravar: [],
    novos: [],
    repetidos: [],
    atualizados: [],
    vinculados: [],
    substituidos: [],
    colisoes: [],
    invalidos: [],
    ignorados: [],
    avisos: [],
    pendencias: [],
    resumo: {},
  };
  const registros = new Map(existentes.importados.map((r) => [r.id, r]));
  const reconciliacao = existentes.reconciliacao;
  const ocupado = (id: string) => {
    for (const c of COLECOES) {
      const doc = existentes[c].find((d) => d.id === id);
      if (doc) return { colecao: c, doc };
    }
    return null;
  };
  interface Item {
    origem: string;
    tipo: "pauta" | "ideias" | "planejamento";
    arquivo: string;
    versao: string;
    hash: string;
    colecao: string;
    doc: Obj;
    materiais: Obj[];
    original?: Obj;
  }
  const itens: Item[] = [];

  /** Quem já usa este id no painel, se não for o mesmo item de origem. */
  function donoDiferente(i: Item, id: string) {
    const reg = registros.get(id),
      doc = ocupado(id)?.doc;
    if (reg && (reg.origem_id !== i.origem || (reg.tipo_origem && reg.tipo_origem !== i.tipo))) return String(reg.origem_id);
    if (!doc) return "";
    if (doc.muse_id !== i.origem || (doc.muse_tipo && doc.muse_tipo !== i.tipo))
      return String(doc.muse_id || "item criado no painel");
    return "";
  }

  function colidir(id: string, envolvidos: Obj[]) {
    const hash = sha256(JSON.stringify(envolvidos));
    plano.colisoes.push({ id, itens: envolvidos });
    for (const e of envolvidos)
      if (e.arquivo) plano.invalidos.push({ arquivo: e.arquivo, erros: [`colisão de identificador: ${e.origem_id} → ${id}`] });
    const chave = `colisao-${id}`;
    const antes = (existentes.conflitos ?? []).find((c) => c.id === chave);
    if (antes?.hash === hash) return;
    plano.gravar.push({
      colecao: "conflitos",
      id: chave,
      doc: { tipo: "colisao", doc_id: id, commit, hash, itens: envolvidos, status: "aberto", criado_em: agora },
    });
  }

  function tratar(i: Item) {
    const id = idNoPainel(i.origem);
    const resumo = {
      id,
      origem_id: i.origem,
      arquivo: i.arquivo,
      titulo: i.doc.titulo,
      colecao: i.colecao,
      tipo: i.tipo,
      dia_sugerido: i.doc.dia_sugerido ?? "",
    };
    const antes = registros.get(id);
    const materiais = juntarMateriais(antes?.materiais, i.materiais);
    const registro = (resultado: string, onde: string, extra: Obj = {}) => ({
      colecao: "importados",
      id,
      doc: {
        origem_id: i.origem,
        tipo_origem: i.tipo,
        arquivo: i.arquivo,
        contrato: i.versao,
        commit,
        hash: i.hash,
        importado_em: agora,
        resultado,
        colecao: onde,
        materiais,
        campos: camposDoGithub(i.doc),
        ...extra,
      },
    });
    const materiaisMudaram = JSON.stringify(materiais) !== JSON.stringify(antes?.materiais ?? []);
    if (materiais.length && (!antes || materiaisMudaram)) plano.pendencias.push({ ...resumo, materiais });

    // vínculos e substituições vêm da tabela, nunca do texto do item
    const pauta = i.tipo === "planejamento" ? reconciliacao?.vinculos?.[i.origem] : undefined;
    const saiu = i.tipo === "planejamento" ? reconciliacao?.substituidos?.[i.origem] : undefined;
    if (pauta || saiu) {
      const lista = pauta ? plano.vinculados : plano.substituidos;
      lista.push({ ...resumo, ...(pauta ? { pauta } : { motivo: saiu }) });
      if (antes?.hash !== i.hash)
        plano.gravar.push(
          registro(pauta ? "vinculado" : "substituido", "", {
            planejamento: i.original,
            ...(pauta ? { pauta, vinculado_a: idNoPainel(pauta) } : { motivo: saiu }),
          }),
        );
      return;
    }

    const lugar = ocupado(id);
    const soMateriais = () => {
      if (materiaisMudaram && antes) plano.gravar.push({ colecao: "importados", id, doc: { ...semId(antes), materiais } });
    };
    if (antes?.hash === i.hash || (antes && !lugar)) {
      // igual ao que já entrou, ou ela apagou o item: não volta sozinho
      plano.repetidos.push(resumo);
      soMateriais();
      return;
    }
    if (lugar) {
      const campos = diferencas(lugar.doc, i.doc, antes?.campos);
      if (!campos.length) {
        plano.repetidos.push(resumo);
        plano.gravar.push(registro(antes ? "mudou_fora_do_texto" : "ja_existia", lugar.colecao));
        return;
      }
      soMateriais();
      const conflito = {
        doc_id: id,
        colecao: lugar.colecao,
        arquivo: i.arquivo,
        commit,
        hash: i.hash,
        campos,
        do_github: camposDoGithub(i.doc),
        status: "aberto",
        criado_em: agora,
      };
      plano.atualizados.push({ ...resumo, colecao: lugar.colecao, campos });
      const aberto = (existentes.conflitos ?? []).find((c) => c.id === id);
      if (aberto?.hash !== i.hash) plano.gravar.push({ colecao: "conflitos", id, doc: conflito });
      return;
    }
    plano.novos.push(resumo);
    plano.gravar.push({ colecao: i.colecao, id, doc: i.doc }, registro("criado", i.colecao));
  }

  const ordenados = [...arquivos].sort((a, b) => (a.caminho < b.caminho ? -1 : a.caminho > b.caminho ? 1 : 0));
  for (const a of ordenados) {
    const pasta = /^(pautas|banco|planejamento)\/[^/]+\.json$/.exec(a.caminho)?.[1];
    if (!pasta) continue;
    if (!caminhoSeguro(a.caminho.normalize("NFD").replace(/[̀-ͯ]/g, ""))) {
      plano.invalidos.push({ arquivo: a.caminho, erros: ["nome de arquivo não aceito"] });
      continue;
    }
    let dados: any;
    try {
      dados = JSON.parse(a.texto);
    } catch {
      plano.invalidos.push({ arquivo: a.caminho, erros: ["JSON inválido"] });
      continue;
    }
    if (pasta === "pautas") {
      const erros = validarPauta(dados);
      if (erros.length) plano.invalidos.push({ arquivo: a.caminho, erros: erros.slice(0, 5) });
      else if (dados.status !== "aguardando_aprovacao")
        plano.ignorados.push({ arquivo: a.caminho, motivo: `status ${dados.status}` });
      else {
        const artigos = artigosDa(dados, arquivos, plano.avisos);
        const { colecao, doc } = documentoDaPauta(dados, a.caminho, artigos, hoje);
        const hash = sha256([a.texto, ...Object.values(artigos).map((x) => x.texto)].join("\u0000"));
        itens.push({
          origem: dados.id,
          tipo: "pauta",
          arquivo: a.caminho,
          versao: versaoDe(dados)!,
          hash,
          colecao,
          doc,
          materiais: pendenciasDa(dados, arquivos, artigos),
        });
      }
      continue;
    }
    const tipo = pasta === "banco" ? "ideias" : "planejamento";
    if (dados?.contrato !== CONTRATO_ATUAL || dados.tipo !== tipo || !Array.isArray(dados.itens)) {
      plano.invalidos.push({ arquivo: a.caminho, erros: [`esperado contrato ${CONTRATO_ATUAL}, tipo ${tipo} e lista itens`] });
      continue;
    }
    dados.itens.forEach((i: any, n: number) => {
      const erros = validarIdeia(i, tipo);
      if (erros.length) {
        plano.invalidos.push({ arquivo: `${a.caminho}#${n + 1}`, erros: erros.slice(0, 5) });
        return;
      }
      if (tipo === "planejamento" && !reconciliacao) {
        plano.ignorados.push({ arquivo: `${a.caminho}#${n + 1}`, motivo: "falta a tabela de reconciliação" });
        return;
      }
      const { id: codigo, horario_sugerido, fontes, resumo = "", tipo_publicacao, ...campos } = i;
      const principal = tipo === "planejamento" ? (tipo_publicacao ?? tipoNoResumo(resumo)) : "";
      const doc = {
        ...campos,
        codigo,
        resumo,
        url: fontes?.[0] ?? "",
        fonte: "Muse",
        tipo: "mercado",
        etapa: "ideia",
        status: "novo",
        criado: hoje,
        semana: hoje,
        muse_id: codigo,
        muse_tipo: tipo,
        muse_arquivo: a.caminho,
        ...(principal ? { tipo_publicacao: principal } : {}),
        ...(horario_sugerido ? { hora_planejada: horario_sugerido } : {}),
      };
      itens.push({
        origem: codigo,
        tipo,
        arquivo: a.caminho,
        versao: CONTRATO_ATUAL,
        hash: sha256(JSON.stringify(i)),
        colecao: "ideias",
        doc,
        materiais: [],
        original: i,
      });
    });
  }

  // identidade: origem, tipo e id estável. Título igual não é repetição.
  const porId = new Map<string, Item[]>();
  for (const i of itens) {
    const id = idNoPainel(i.origem);
    porId.set(id, [...(porId.get(id) ?? []), i]);
  }
  for (const i of itens) {
    const id = idNoPainel(i.origem);
    const grupo = porId.get(id)!;
    const dono = grupo.length === 1 ? donoDiferente(i, id) : "";
    if (grupo.length > 1) {
      if (grupo[0] === i)
        colidir(
          id,
          grupo.map((x) => ({ origem_id: x.origem, tipo: x.tipo, arquivo: x.arquivo })),
        );
    } else if (dono)
      colidir(id, [
        { origem_id: i.origem, tipo: i.tipo, arquivo: i.arquivo },
        { origem_id: dono, tipo: "painel", arquivo: "" },
      ]);
    else {
      if (i.colecao === "rascunhos")
        i.doc.opcao =
          1 +
          [...existentes.rascunhos, ...plano.gravar.filter((g) => g.colecao === "rascunhos").map((g) => g.doc)].filter(
            (r) => r.categoria === "espontânea" && r.dia_sugerido === i.doc.dia_sugerido,
          ).length;
      tratar(i);
    }
  }

  // perto de um agendamento real não é repetição: só um aviso para conferir
  const agendados = [
    ...(existentes.externos ?? []).map((e) => ({ data: e.data, hora: e.hora })),
    ...existentes.rascunhos.filter((r) => r.agendar_data).map((r) => ({ data: r.agendar_data, hora: r.agendar_hora })),
  ];
  for (const g of plano.gravar) {
    if (!(COLECOES as readonly string[]).includes(g.colecao)) continue;
    const x = agendados.find(
      (e) =>
        e.data === g.doc.dia_sugerido &&
        (!g.doc.hora_planejada || !e.hora || Math.abs(minutos(e.hora) - minutos(g.doc.hora_planejada)) <= PERTO_MIN),
    );
    if (!x) continue;
    const texto = `Há uma publicação agendada em ${x.data.slice(8)}/${x.data.slice(5, 7)}${x.hora ? ` às ${x.hora}` : ""}.`;
    if (g.doc.muse_tipo === "planejamento") g.doc.aviso = texto;
    plano.avisos.push(`${g.id}: ${texto}`);
  }
  for (const m of arquivos)
    if (
      m.caminho.startsWith("materiais/") &&
      !(EXTENSOES as readonly string[]).includes(m.caminho.split(".").pop()!.toLowerCase())
    )
      plano.avisos.push(`${m.caminho}: formato não aceito`);

  plano.resumo = {
    commit,
    quando: agora,
    novos: plano.novos.length,
    repetidos: plano.repetidos.length,
    atualizados: plano.atualizados.length,
    vinculados: plano.vinculados.length,
    substituidos: plano.substituidos.length,
    colisoes: plano.colisoes.length,
    invalidos: plano.invalidos.length,
    ignorados: plano.ignorados.length,
    pendencias: plano.pendencias.length,
    avisos: plano.avisos.slice(0, 30),
    erros: plano.invalidos.slice(0, 20),
  };
  return plano;
}

/** Ela decidiu o conflito. "github" troca só o conteúdo, e nunca de post aprovado, agendado ou publicado. */
export function resolverConflito(
  conflito: Obj,
  atual: Obj | undefined,
  registro: Obj | undefined,
  escolha: "painel" | "github",
  agora: string,
): { gravar: GravacaoDaImportacao[]; aviso?: string } | { erro: string } {
  if (conflito.status !== "aberto") return { erro: "Este conflito já foi resolvido." };
  if (conflito.tipo === "colisao") return { erro: "Colisão de identificador: corrija o id na origem." };
  if (!atual) return { erro: "O item não existe mais no painel." };
  const gravar: GravacaoDaImportacao[] = [];
  const mexido = conflito.campos.some((c: Obj) => String(atual[c.campo] ?? "") !== c.painel);
  if (mexido) {
    const campos = conflito.campos.map((c: Obj) => ({ ...c, painel: String(atual[c.campo] ?? "") }));
    return {
      gravar: [{ colecao: "conflitos", id: conflito.doc_id, doc: { ...semId(conflito), campos } }],
      aviso: "O texto mudou no painel depois. Atualizei a comparação; confira e decida de novo.",
    };
  }
  if (escolha === "github") {
    if (["aprovado", "agendado", "publicado"].includes(atual.status) || atual.agendar_data || atual.status === "usado")
      return {
        erro:
          atual.status === "usado"
            ? "A pauta já virou rascunho. Ajuste o texto no próprio post."
            : "O post está aprovado, agendado ou publicado. Cancele a aprovação antes de trocar o texto.",
      };
    const { id: _, ...doc } = atual;
    for (const c of conflito.campos) {
      doc[c.campo] = c.github;
      if (c.campo === "linkedin") doc.linkedin_original = c.github;
    }
    gravar.push({ colecao: conflito.colecao, id: conflito.doc_id, doc });
  }
  const { id: _r, ...reg } = registro ?? ({} as Obj);
  gravar.push(
    {
      colecao: "importados",
      id: conflito.doc_id,
      doc: {
        ...reg,
        campos: conflito.do_github,
        arquivo: conflito.arquivo,
        commit: conflito.commit,
        hash: conflito.hash,
        colecao: conflito.colecao,
        resultado: escolha === "github" ? "atualizado_por_decisao" : "mantido_o_painel",
        importado_em: agora,
      },
    },
    {
      colecao: "conflitos",
      id: conflito.doc_id,
      doc: { ...conflito, id: undefined, status: "resolvido", escolha, resolvido_em: agora },
    },
  );
  delete gravar.at(-1)!.doc.id;
  return { gravar };
}
