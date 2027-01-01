/* A tela do painel. As regras que dá pra testar moram em src/core. CONFIG e ARTE entram na construção (scripts/construir.mjs), e {{chave}} vira o valor do CONFIG. */
import {
  acharChoques,
  cargoLegivel,
  chaveTitulo,
  classificarStack,
  comPlanoB,
  DIAS_ENTRE_COPIAS,
  emDolar,
  extrairJson,
  FERRAMENTAS,
  guardarTempos,
  resumirTempo,
  fatiar,
  juntar,
  LETRAS_POR_TOKEN,
  marcarChoques,
  normalizar,
  periodo,
  precisaCopiar,
  PRECOS_CONFERIDOS_EM,
  promptMuricy,
  proximaVaga,
  semRetorno,
  totalTokens,
  validarItens,
  ehData,
  ehHora,
  digitos,
  ehMiniAula,
  rascunhoDaPauta,
  PASSOS,
  NOME_DA_ACAO,
  opcaoAberta,
  passoDaPauta,
  acaoDaPauta,
  situacaoDaPauta,
  planoDaPauta,
  camposDoAgendamento,
  aplicarMedidas,
  planejar,
  hojeNoFuso,
  lerProjeto,
  painel5k,
  semearProjeto,
  rascunhosDoPost,
  possivelRepeticao,
  coletarPaginas,
  comPrazo,
  ehTrocaDeVersao,
  estadoConexao,
  foiMedido,
  identidade,
  lerSaude,
  POR_CALL_TOOL,
  POR_PAGINA,
  seguidoresParaGravar,
  LEITURAS_DE_SERIE,
  LEITURA_DE_AGENDADOS,
  lerAgendados,
  DIAS_DE_SERIE,
  MAX_POR_SINCRONIA,
  coletarSerie,
  comoPublicacao,
  elegiveis,
  fundirHistorico,
  gravarComTrava,
  temTrava,
  somarDias,
  assinaturaDaAprovacao,
  noBanco,
} from "../core";
import { plugar } from "divino:extra";
import { tela5k } from "./projeto5k";
import { estrategia } from "./estrategia";
import { importacao } from "./importacao";
import { editorial } from "./editorial";
import { resumoDaTela, telaHistorico } from "./historico";
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const link = (u, t = "Abrir fonte") =>
  /^https:\/\//i.test(u || "") ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : "";
const num = (v) => Number(v) || 0,
  fmt = (v) => Math.round(v).toLocaleString("pt-BR"),
  pct = (v) => (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%";
const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const today = () => iso(new Date()),
  addDays = (s, n) => {
    const d = new Date(s + "T12:00:00");
    d.setDate(d.getDate() + n);
    return iso(d);
  };
const br = (s) =>
  /^\d{4}-\d{2}-\d{2}/.test(s || "") ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) : esc(s || "");
const norm = normalizar;

const AVATAR = ARTE.avatar ?? ARTE.felizL;
const COLS = [
  "topicos",
  "ideias",
  "projetos",
  "rascunhos",
  "voluntariado",
  "eventos",
  "metricas",
  "notas",
  "execucoes",
  "insights",
  "config",
  "seguidores",
  "historico",
  "compromissos",
  "vagas",
  "shows",
  "experimentos",
  "avaliacoes",
  "recomendacoes",
  "perfil",
  "importacoes",
  "importados",
  "conflitos",
];
const D = Object.fromEntries(COLS.map((c) => [c, []]));
let db = null,
  ai = null,
  dl = null,
  mcp = null,
  canWrite = true,
  loaded = new Set(),
  editing = false,
  q = "",
  F = {},
  tab = "visao",
  slow = false,
  pview = "data";
try {
  const v = localStorage.getItem("pauta");
  if (["quadro", "ano", "producao", "exp"].includes(v)) pview = v;
} catch {}

/* ---------- esquema dos itens (gera formulários) ---------- */
const CAT = ["novidade", "artigo", "projeto"],
  ESP = "espontânea",
  MINI = "mini-aula",
  CATS = [...CAT, MINI, ESP],
  SUB = ["humor", "cotidiano", "opinião", "reflexão", "dica técnica"];
const isEsp = (x) => x?.categoria === ESP,
  isOpt = (x) => isEsp(x) && !!x.opcao && x.status === "rascunho" && x.escolhida !== "sim";
const mod = (m) => !F.modal || (F.modal === "espontânea" ? m.categoria === ESP : m.categoria !== ESP);
function optsDialog(dia) {
  const a = D.rascunhos.filter((r) => isOpt(r) && r.dia_sugerido === dia).sort((x, y) => num(x.opcao) - num(y.opcao));
  open(
    `<h2>Espontânea de ${WD[dow(dia)]}, ${br(dia).slice(0, 5)}</h2><p class="small muted">Escolha uma, ou nenhuma. Escolher descarta as outras, e dá pra desfazer.</p><div class="rows">${a.map((r) => `<div class="opt"><div class="t"><span class="tag blue">${esc(r.subtipo || "espontânea")}</span>${valTag(r)}<p style="white-space:pre-line;margin:8px 0">${esc(r.linkedin)}</p>${r.demo ? `<div class="small muted"><b>Demonstração:</b> ${esc(r.demo)}</div>` : ""}${r.validacao ? `<div class="small muted"><b>Conferido em:</b> ${esc(r.validacao)}</div>` : ""}</div><div class="acts"><button class="gold" data-a="escolher" data-id="${esc(r.id)}">Escolher esta</button><button data-a="texto" data-id="${esc(r.id)}">Abrir</button></div></div>`).join("") || empty("Nenhuma opção para este dia.")}</div>`,
  );
}
async function chooseOpt(id) {
  const r = get("rascunhos", id);
  if (!r) return;
  const sib = D.rascunhos.filter((q) => q.id !== id && isOpt(q) && q.dia_sugerido === r.dia_sugerido);
  if (sib.length && !(await ask(impactoDasOutras(sib).join(" "), "Aceitar e descartar as outras"))) return;
  await patch("rascunhos", id, { escolhida: "sim" });
  for (const q of sib) await patch("rascunhos", q.id, { status: "descartado", descartada_por: id });
  draft(id);
  toast(sib.length ? "Escolhida. As outras opções do dia foram descartadas." : "Escolhida.", async () => {
    await patch("rascunhos", id, { escolhida: "" });
    for (const q of sib) await patch("rascunhos", q.id, { status: "rascunho", descartada_por: "" });
    toast("Voltou como estava");
  });
}
const impactoDasOutras = (sib) => [
  `Aceitar esta pauta descarta ${sib.length === 1 ? "a outra opção" : `as outras ${sib.length} opções`} do mesmo dia: ${sib.map((q) => q.titulo || String(q.linkedin).slice(0, 40)).join("; ")}.`,
  "O texto fica guardado e dá para recuperar.",
];
const expo = () => get("config", "experimento");
function expLine() {
  const e = expo();
  if (!e?.inicio) return "";
  const t = today(),
    tot = num(e.semanas) || 4;
  if (t < e.inicio) return `<div class="small muted">Experimento das espontâneas começa em ${br(e.inicio).slice(0, 5)}</div>`;
  if (t > e.fim) return `<div class="small muted">Experimento terminou em ${br(e.fim).slice(0, 5)}. Hora de avaliar.</div>`;
  const n = Math.min(tot, Math.floor((new Date(t) - new Date(e.inicio)) / 6048e5) + 1);
  return `<div class="small muted">Experimento: semana ${n} de ${tot} · <a href="#" data-a="checkin">check-in da semana</a></div>`;
}
function checkin() {
  const e = expo() || {},
    wk = curWeek(),
    cur = (e.checkins || []).find((c) => c.semana === wk) || {},
    opts = (v) => [1, 2, 3, 4, 5].map((n) => `<option${num(v) === n ? " selected" : ""}>${n}</option>`).join("");
  open(
    `<h2>Check-in da semana</h2><p class="small muted">Dois números e uma frase. É só pra você comparar no fim das 4 semanas.</p><form id="cki" class="form"><label>Esforço pra manter o ritmo (1 leve, 5 pesado)<select name="esforco">${opts(cur.esforco)}</select></label><label>Satisfação com o que publicou (1 a 5)<select name="satisfacao">${opts(cur.satisfacao)}</select></label><label class="wide">Como foi?<textarea name="nota" rows="3">${esc(cur.nota || "")}</textarea></label><div class="acts"><button class="primary" type="submit">Salvar</button></div></form>`,
  );
  $("#cki").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.target)),
      list = (e.checkins || []).filter((c) => c.semana !== wk);
    list.push({ semana: wk, esforco: num(f.esforco), satisfacao: num(f.satisfacao), nota: String(f.nota || "").trim() });
    if (await save("config", "experimento", { ...e, checkins: list })) {
      dlg.close();
      toast("Check-in salvo");
    }
  };
}
function spWarn() {
  const mon = addDays(today(), -dow(today())),
    end = addDays(mon, 6),
    sp = D.metricas.filter((x) => x.patrocinado === "sim"),
    w = sp.filter((x) => x.data >= mon && x.data <= end),
    msgs = [];
  if (w.length > 1) msgs.push(`${w.length} posts impulsionados nesta semana. A regra do experimento é no máximo 1.`);
  const e = sp.filter((x) => x.categoria === ESP);
  if (e.length)
    msgs.push(`Espontânea marcada como impulsionada (${esc(e[0].titulo || "post")}). Pela regra, espontâneas são só orgânicas.`);
  return msgs.map((m) => `<div class="note">${m}</div>`).join("");
}
function ages(a) {
  const g = { editorial: [], espontânea: [] };
  a.forEach((m) => g[isEsp(m) ? "espontânea" : "editorial"].push(m));
  const avg = (l, k) => {
    const v = l.map((m) => num(m[k])).filter((n) => n > 0);
    return v.length ? { v: v.reduce((x, y) => x + y, 0) / v.length, n: v.length } : null;
  };
  return `<div class="scroll"><table><thead><tr><th>Modalidade</th>${["24h", "48h", "72h"].map((h) => `<th class="n">${h}</th>`).join("")}</tr></thead><tbody>${Object.entries(
    g,
  )
    .map(
      ([k, l]) =>
        `<tr><td>${k}</td>${["24h", "48h", "72h"]
          .map((h) => {
            const r = avg(l, "imp_" + h);
            return `<td class="n">${r ? fmt(r.v) + ` <small>(${r.n})</small>` : "—"}</td>`;
          })
          .join("")}</tr>`,
    )
    .join(
      "",
    )}</tbody></table></div><div class="small muted" style="margin-top:6px">Média de impressões na mesma idade do post, entre os que têm o número anotado (entre parênteses, quantos). Preencha em “Editar os números”.</div>`;
}
const S = {
  vagas: {
    nome: "vaga",
    f: [
      ["cargo", "Cargo"],
      ["empresa", "Empresa"],
      ["status", "Situação", ["avaliar", "candidatada", "pendente", "em_processo", "encerrada", "descartada"]],
      ["link", "Link da vaga (https)"],
      ["local", "Local"],
      ["prazo", "Prazo", "date"],
      ["detalhe", "Próximo passo ou situação", "area"],
      ["resumo", "Por que combina", "area"],
      ["lacunas", "O que falta", "area"],
      ["descricao", "Descrição da vaga (vai junto pro GPT)", "area"],
      ["resposta_texto", "Resposta pronta", "area"],
    ],
  },
  topicos: {
    nome: "tópico",
    f: [
      ["titulo", "Título"],
      ["categoria", "Categoria"],
      ["fonte", "Fonte"],
      ["url", "Link (https)"],
      ["publicado", "Publicado em", "date"],
      ["relevancia", "Relevância (1 a 5)", "number"],
      ["resumo", "Resumo", "area"],
      ["porque", "Por que importa pra mim", "area"],
      ["status", "Status", ["novo", "salvo", "usado", "descartado"]],
    ],
  },
  ideias: {
    nome: "ideia",
    f: [
      ["titulo", "Título"],
      ["tipo", "Tipo", ["mercado", "repertorio", "humor", "livros"]],
      ["fonte", "Fonte"],
      ["publicado", "Publicado em", "date"],
      ["url", "Link (https)"],
      ["resumo", "Resumo", "area"],
      ["gancho", "Gancho do post", "area"],
      ["status", "Status", ["novo", "salvo", "usado", "descartado"]],
    ],
  },
  projetos: {
    nome: "projeto",
    f: [
      ["veredito", "Veredito", ["virar case", "manter", "arquivar"]],
      ["repo", "Repositório"],
      ["url", "Link (https)"],
      ["ultimo_commit", "Último commit", "date"],
      ["commits_7d", "Commits em 7 dias", "number"],
      ["resumo", "O que mudou", "area"],
      ["angulo", "Sugestão de post", "area"],
      ["vale_medium", "Vale artigo no Medium?", ["não", "sim"]],
      ["status", "Status", ["novo", "salvo", "usado", "descartado"]],
    ],
  },
  voluntariado: {
    nome: "vaga voluntária",
    f: [
      ["org", "Organização"],
      ["acao", "Ação / vaga"],
      ["status", "Inscrições", ["aberta", "a abrir", "a confirmar", "encerrada"]],
      ["modalidade", "Modalidade", ["remoto", "presencial", "híbrido", "a confirmar"]],
      ["local", "Local"],
      ["area", "Área"],
      ["setor", "Setor", ["Tecnologia", "Outros setores"]],
      ["prazo", "Prazo", "date"],
      ["url", "Link (https)"],
      ["resumo", "Resumo", "area"],
      ["verificado", "Verificado em", "date"],
      ["meu_status", "Meu status", ["", "interessada", "inscrita", "participando", "não quero"]],
    ],
  },
  eventos: {
    nome: "evento",
    f: [
      ["nome", "Nome"],
      ["tipo", "Tipo", ["Evento", "Hackathon", "Desafio ou concurso"]],
      ["data_texto", "Data (texto)"],
      ["data_inicio", "Data de início", "date"],
      ["data_fim", "Data de término", "date"],
      ["prazo", "Prazo de inscrição ou envio", "date"],
      ["premio", "Prêmio"],
      ["pago", "Valor", ["Gratuito", "Pago", "Gratuito (stream)", "A confirmar"]],
      ["status", "Status", ["Confirmado", "A confirmar", "Cancelado"]],
      ["prioridade", "Prioridade", ["Alta", "Média", "Baixa"]],
      ["formato", "Formato", ["presencial", "online"]],
      ["local", "Local"],
      ["site", "Site (https)"],
      ["stack", "Stack / assunto"],
      ["como_ajuda", "Como me ajuda", "area"],
      ["obs", "Observações", "area"],
      ["meu_status", "Meu status", ["", "quero ir", "inscrita", "fui", "não vou"]],
    ],
  },
  metricas: {
    nome: "métrica de post",
    f: [
      ["titulo", "Post (título curto)"],
      ["categoria", "Categoria", ["novidade", "artigo", "projeto", "espontânea", "outro"]],
      ["subtipo", "Subtipo (espontâneas)", ["", "humor", "cotidiano", "opinião", "reflexão", "dica técnica"]],
      ["formato", "Formato", ["texto", "imagem", "carrossel", "vídeo", "documento", "link", "enquete"]],
      ["data", "Data da postagem", "date"],
      ["hora", "Horário", "time"],
      ["impressoes", "Impressões", "number"],
      ["alcance", "Alcance", "number"],
      ["seguidores_novos", "Seguidores novos", "number"],
      ["reacoes", "Reações", "number"],
      ["comentarios", "Comentários", "number"],
      ["reposts", "Compartilhamentos", "number"],
      ["salvamentos", "Salvamentos", "number"],
      ["envios", "Envios", "number"],
      ["cliques", "Cliques no link", "number"],
      ["visitas_perfil", "Visitas ao perfil", "number"],
      ["medido_em", "Medido em", "date"],
      ["imp_24h", "Impressões em 24h", "number"],
      ["imp_48h", "Impressões em 48h", "number"],
      ["imp_72h", "Impressões em 72h", "number"],
      ["comentarios_proprios", "Desses comentários, quantos são meus", "number"],
      ["patrocinado", "Impulsionado?", ["não", "sim"]],
      ["gasto", "Gasto com impulsionamento (R$)", "number"],
      ["impulso", "Confirmação de impulsionamento", ["", "não impulsionado", "impulsionado", "só anúncio"]],
      ["impulso_inicio", "Impulsionamento: início", "date"],
      ["impulso_fim", "Impulsionamento: fim", "date"],
      ["ads_origem", "Origem dos números do anúncio", ["", "relatório de anúncios"]],
      ["ads_impressoes", "Impressões do anúncio", "number"],
      ["ads_cliques", "Cliques do anúncio", "number"],
      ["url", "Link do post (https)"],
      ["nota", "Observações", "area"],
    ],
  },
  notas: {
    nome: "nota",
    f: [
      ["texto", "Nota", "area"],
      ["tags", "Tags (separadas por vírgula)"],
      ["url", "Link (https)"],
      ["fixada", "Fixar no topo", ["não", "sim"]],
    ],
  },
  compromissos: {
    nome: "compromisso a enviar",
    f: [
      ["titulo", "Compromisso"],
      ["data", "Dia", "date"],
      ["inicio", "Começa", "time"],
      ["fim", "Termina", "time"],
      [
        "ramo",
        "Tipo",
        [
          "PESSOAL",
          "ESPIRITUAL",
          "FÍSICO",
          "SAÚDE",
          "ESTUDO",
          "CARREIRA",
          "CONTEÚDO",
          "TRABALHO",
          "PROJETO",
          "AUTOCUIDADO",
          "ORGANIZAÇÃO",
        ],
      ],
      ["local", "Onde"],
    ],
  },
  rascunhos: { nome: "rascunho", f: [] },
};

/* ---------- dados ---------- */
const T = document.getElementById("toast");
function toast(m, undo) {
  const d = document.getElementById("dlg"),
    host = d?.open ? d : document.body;
  if (T.parentNode !== host) host.appendChild(T);
  clearTimeout(toast.h);
  if (!m) {
    T.style.display = "none";
    return;
  }
  T.textContent = m;
  if (undo) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "Desfazer";
    b.onclick = () => {
      T.style.display = "none";
      undo();
    };
    T.appendChild(b);
  }
  T.style.display = "flex";
  toast.h = setTimeout(() => (T.style.display = "none"), undo ? 7000 : 3600);
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const get = (c, id) => (c === "vagas" ? vaga(id) : D[c].find((x) => x.id === id));
async function save(c, id, data) {
  const clean = { ...data };
  delete clean.id;
  if (!db) {
    const i = D[c].findIndex((x) => x.id === id);
    const o = { ...clean, id };
    i < 0 ? D[c].push(o) : (D[c][i] = o);
    render();
    return true;
  }
  try {
    await db.doc(c + "/" + id).set(clean);
    return true;
  } catch (e) {
    toast("Não consegui salvar: " + (e.message || e.code));
    return false;
  }
}
const patch = (c, id, p) => {
  const o = get(c, id);
  return save(c, id, { ...(o || {}), ...p });
};
async function remove(c, id) {
  if (!db) {
    D[c] = D[c].filter((x) => x.id !== id);
    render();
    return;
  }
  try {
    await db.doc(c + "/" + id).delete();
  } catch (e) {
    toast("Não consegui excluir: " + (e.message || e.code));
  }
}
let rq = 0;
const later = () => {
  if (!rq)
    rq = requestAnimationFrame(() => {
      rq = 0;
      render();
    });
};
async function boot() {
  if (!window.claude) {
    banner("Prévia sem banco de dados: nada é salvo aqui.");
    render();
    return;
  }
  const [a, b, c, m] = await Promise.all([claude.use("db"), claude.use("sample"), claude.use("downloads"), claude.use("mcp")]);
  db = a;
  ai = medir(b);
  dl = c;
  mcp = m;
  if (!db) {
    banner("Banco de dados indisponível nesta visualização.");
    render();
    return;
  }
  const timer = setTimeout(() => {
    if (loaded.size < COLS.length) {
      slow = true;
      banner("Ainda carregando… os dados podem estar desatualizados.");
      render();
    }
  }, 10000);
  COLS.forEach((col) =>
    db.collection(col).onSnapshot(
      (s) => {
        D[col] = s.docs.map((d) => ({ ...d.data(), id: d.id }));
        loaded.add(col);
        if (loaded.size === COLS.length) {
          clearTimeout(timer);
          banner("");
          setTimeout(zAuto, 50);
          clearTimeout(boot.b);
          boot.b = setTimeout(() => autoBackup(), 9000);
          try {
            if (localStorage.getItem("agentesOk") === "1") setTimeout(trLoad, 1500);
          } catch {}
        }
        later();
      },
      (e) => {
        slow = true;
        banner("Erro ao ler os dados (" + e.code + "). Recarregue a página.");
        later();
      },
    ),
  );
  render();
}
function banner(t) {
  const a = $("#aviso");
  a.textContent = t;
  a.style.display = t ? "block" : "none";
}

/* ---------- modais ---------- */
const dlg = $("#dlg");
function open(html) {
  dlg.dirty = dlg.persist = dlg.oncancel = null;
  if (!html.includes('id="pv"')) dlg.classList.remove("wide");
  dlg.innerHTML = `<div class="dlg"><button type="button" class="x" data-x aria-label="Fechar">✕</button>${html}</div>`;
  if (!dlg.open) {
    dlg.showModal();
    dlg.scrollTop = 0;
    if (!dlg.classList.contains("wide"))
      (dlg.querySelector(".dlg input,.dlg textarea,.dlg select") || dlg.querySelector(".dlg button:not(.x),.dlg a"))?.focus();
  }
}
function ask(msg, label = "Excluir") {
  return new Promise((res) => {
    open(
      `<h2>${esc(msg)}</h2><div class="acts"><button class="primary" id="ok">${label}</button><button id="no">Cancelar</button></div>`,
    );
    $("#ok").onclick = () => {
      dlg.close();
      res(true);
    };
    $("#no").onclick = () => {
      dlg.close();
      res(false);
    };
    $("#ok").focus();
    dlg.oncancel = () => res(false);
  });
}
function field([k, l, t], v) {
  let c;
  if (Array.isArray(t))
    c = `<select name="${k}">${t.map((o) => `<option value="${esc(o)}"${o === (v ?? t[0]) ? " selected" : ""}>${esc(o || "—")}</option>`).join("")}</select>`;
  else if (t === "area") c = `<textarea name="${k}" rows="3">${esc(v)}</textarea>`;
  else c = `<input name="${k}" type="${t || "text"}" ${t === "number" ? 'min="0" step="1"' : ""} value="${esc(v)}">`;
  return `<label class="${t === "area" || k === "titulo" ? "wide" : ""}">${esc(l)}${c}</label>`;
}
function edit(col, id, preset = {}) {
  if (col === "rascunhos") return draft(id, preset);
  const o = id ? get(col, id) : { ...preset };
  if (!o) return;
  if (col === "metricas" && !id) {
    o.data ??= today();
    o.medido_em ??= today();
  }
  let fields = S[col].f.map((f) => field(f, o[f[0]])).join("");
  if (col === "metricas") {
    const main = ["titulo", "categoria", "data", "hora", "impressoes", "alcance", "seguidores_novos", "reacoes"],
      pick = (k) => S[col].f.find((f) => f[0] === k),
      rest = S[col].f.filter((f) => !main.includes(f[0])),
      has = rest.some(([k]) => !["formato", "medido_em", "url"].includes(k) && String(o[k] ?? "") !== "");
    fields =
      main.map((k) => field(pick(k), o[k])).join("") +
      `<details class="more"${has ? " open" : ""}><summary>Mais detalhes: formato, comentários, salvamentos, cliques e outros</summary><div class="form">${rest.map((f) => field(f, o[f[0]])).join("")}</div></details>`;
  }
  open(
    `<h2>${col === "metricas" ? (id ? "Editar os números" : "Registrar os números") : (id ? "Editar" : "Adicionar") + " " + S[col].nome}</h2>${col === "metricas" && o.fonte === "zernio" ? '<div class="note">Os números deste post vêm do Zernio e são atualizados por lá. Título, categoria, formato, envios e observações são seus.</div>' : ""}<form id="fm"><div class="form${col === "metricas" ? " quick" : ""}">${fields}</div><div class="acts dock" style="margin-top:14px"><button class="primary">Salvar</button><button type="button" data-x>Cancelar</button>${id ? '<button type="button" class="danger" id="del">Excluir</button>' : ""}</div></form>`,
  );
  $("#fm").onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    S[col].f.forEach(([k, , t]) => {
      if (t === "number") v[k] = v[k] === "" ? "" : Math.max(0, num(v[k]));
    });
    if (col === "metricas" && (!v.titulo || !v.data || !v.hora)) return toast("Preencha título, data e horário.");
    if (await save(col, id || newId(), { ...o, ...v, criado: o.criado || today() })) {
      dlg.close();
      toast("Salvo");
    }
  };
  const form = $("#fm"),
    shot = () => JSON.stringify([...new FormData(form)]),
    base = shot();
  dlg.dirty = () => form.isConnected && shot() !== base;
  dlg.persist = async () => {
    form.requestSubmit();
    return false;
  };
  if (col === "metricas") {
    form.querySelectorAll("input[type=number]").forEach((i) => (i.inputMode = "numeric"));
    if (!id && o.titulo) form.elements.impressoes.focus();
  }
  const d = $("#del");
  if (d)
    d.onclick = async () => {
      if (await ask("Excluir este item?")) {
        const old = { ...o };
        await remove(col, id);
        toast("Excluído", () => save(col, id, old));
      }
    };
}
const B = { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec };
function bold(s) {
  return [...s.normalize("NFD")]
    .map((ch) => {
      const c = ch.charCodeAt(0);
      if (c >= 65 && c <= 90) return String.fromCodePoint(B.upper + c - 65);
      if (c >= 97 && c <= 122) return String.fromCodePoint(B.lower + c - 97);
      if (c >= 48 && c <= 57) return String.fromCodePoint(B.digit + c - 48);
      return ch;
    })
    .join("");
}
const STATUS = ["rascunho", "aprovado", "agendado", "publicado"];
const GAP = /\[\s*(conta aqui|tell it here|N(?=\])|link\b|inserir|preencher|completar|add\b|insert\b)[^\]\n]*\](?!\()/gi;
const gaps = (...t) =>
  t.flatMap(
    (x) =>
      String(x || "")
        .replace(/```[\s\S]*?```|`[^`\n]*`/g, "")
        .match(GAP) || [],
  );
const CANAL = ["rascunho", "agendado", "publicado", "cancelado"];
const mask = (t) => String(t || "").replace(/```[\s\S]*?```|`[^`\n]*`/g, (m) => " ".repeat(m.length));
function reveal(ta, a, b) {
  const m = ta.cloneNode();
  m.removeAttribute("name");
  m.style.cssText = `position:absolute;visibility:hidden;height:0;min-height:0;width:${ta.offsetWidth}px`;
  m.value = ta.value.slice(0, a);
  ta.parentNode.appendChild(m);
  const y = m.scrollHeight;
  m.remove();
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(a, b);
  ta.scrollTop = Math.max(0, y - ta.clientHeight / 2);
  ta.scrollIntoView({ block: "center" });
}
const calErr = (e) =>
  ({
    needs_reauth: "Reconecte o Google Agenda nas configurações do Claude.",
    server_not_connected: "Conecte o Google Agenda nas configurações do Claude.",
    approval_required: "Falta autorizar o painel a usar sua Agenda.",
    not_in_manifest: "A Agenda não está liberada para este painel.",
    server_unavailable: "A Agenda não respondeu. Confira lá antes de tentar de novo.",
    upstream_error: "Resposta incerta. Confira sua Agenda antes de tentar de novo.",
  })[e.code] || "Não consegui salvar na Agenda. Confira sua Agenda.";
async function copy(text, el) {
  if (!text) return toast("Nada pra copiar ainda.");
  try {
    await navigator.clipboard.writeText(text);
    toast("Copiado");
  } catch {
    el?.select();
    toast("Selecione o texto e use Ctrl+C");
  }
}
const baseEp = () => {
  const n = parseInt(String(get("config", "agentes")?.ultimo_episodio ?? "").replace(/\D+/, ""), 10);
  return Number.isFinite(n) ? n : 3;
};
const nextEp = (key) =>
  Math.max(baseEp(), ...D.rascunhos.filter((r) => r.id !== key && r.status !== "descartado").map((r) => num(r.episodio))) + 1;
function examples(key) {
  const a = D.rascunhos
    .filter((r) => r.id !== key && r.linkedin_aprovado)
    .sort((x, y) => String(y.editado).localeCompare(String(x.editado)))
    .slice(0, 3);
  return a.length
    ? "\n\nTextos que ela aprovou antes (imite o jeito de escrever, não copie fatos):\n" +
        a.map((r) => "---\n" + r.linkedin_aprovado.slice(0, 1500)).join("\n")
    : "";
}
const chTags = (x) =>
  (x.categoria === "artigo" ? ["medium", "devto"] : x.categoria === "projeto" && x.medium ? ["medium"] : [])
    .map(
      (c) =>
        `<span class="tag ${x[c + "_status"] === "publicado" ? "good" : ""}">${c === "devto" ? "dev.to" : "Medium"}: ${esc(x[c + "_status"] || "rascunho")}</span>`,
    )
    .join("");
const pubDate = (r) => r.publicado_em || r.agendar_data || r.dia_sugerido || "";
const pending = () =>
  D.rascunhos.filter(
    (r) =>
      r.status === "publicado" &&
      pubDate(r) &&
      pubDate(r) <= addDays(today(), -2) &&
      !D.metricas.some((m) => m.rascunho_id === r.id || norm(m.titulo || "") === norm(r.titulo || "")),
  );
function pendingCard() {
  const p = pending();
  return p.length
    ? `<div class="card pend"><h2>Faltam os números</h2><div class="rows">${p.map((r) => `<div><span class="tag warn">${br(pubDate(r)).slice(0, 5)}</span><div class="t"><b>${esc(r.titulo)}</b></div><button class="mini" data-a="medir" data-id="${esc(r.id)}">Registrar</button></div>`).join("")}</div></div>`
    : "";
}
function goal() {
  const m = monday(),
    days = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(m, n)),
    st = days.map((d) => {
      const p = postsOn(d);
      return p.some((r) => r.status === "publicado") ? "on" : p.some((r) => r.status === "agendado") ? "half" : "";
    }),
    done = st.filter((x) => x === "on").length,
    sch = st.filter((x) => x === "half").length;
  const f = [...D.seguidores].sort((a, b) => String(a.data).localeCompare(String(b.data))),
    last = f.at(-1),
    prev = f.at(-2),
    diff = prev ? num(last.total) - num(prev.total) : 0;
  let chart = "";
  if (f.length > 1) {
    const pts = f.slice(-24),
      v = pts.map((p) => num(p.total)),
      lo = Math.min(...v),
      hi = Math.max(...v),
      X = (i) => 10 + (i * 580) / (pts.length - 1),
      Y = (n) => (hi === lo ? 45 : 80 - ((n - lo) * 70) / (hi - lo));
    chart = `<svg viewBox="0 0 600 92" role="img" aria-label="Evolução do total de seguidores" style="width:100%;height:auto"><path d="${v.map((n, i) => (i ? "L" : "M") + X(i) + " " + Y(n)).join("")}" fill="none" stroke="var(--s1)" stroke-width="2"/>${pts.map((p, i) => `<circle cx="${X(i)}" cy="${Y(v[i])}" r="4.5" fill="var(--s1)" stroke="var(--surface)" stroke-width="2" tabindex="0" data-tip="${br(p.data)}: ${fmt(v[i])} seguidores"/>`).join("")}</svg>`;
  }
  return `<div class="goal"><div><div class="dots d7" role="img" aria-label="${done} dias com post no ar, ${sch} agendados">${st.map((c, i) => `<span><i class="${c}"></i>${DIAS[i]}</span>`).join("")}</div><b>${done} de 7 dias no ar</b><div class="small muted">Semana de ${br(m).slice(0, 5)} · ${sch} agendado(s)${done === 7 ? " · semana completa ✦" : ""}</div>${expLine()}</div>
 <div><b>${last ? fmt(num(last.total)) + " seguidores" : "Seguidores: nada anotado"}</b><div class="small muted">${prev ? `${diff >= 0 ? "+" : ""}${fmt(diff)} desde ${br(prev.data).slice(0, 5)}` : last ? `anotado em ${br(last.data).slice(0, 5)}` : "Anote o total pra ver a evolução."}</div><div class="followform"><input id="seg" type="number" min="0" step="1" placeholder="Total hoje" aria-label="Total de seguidores hoje"><button type="button" class="mini" data-a="seguir">Anotar</button></div></div></div>${chart}`;
}
function agBtn(c, x, d) {
  if (!d || d < today()) return "";
  return x.agenda_data === d
    ? '<span class="tag good">na Agenda ✓</span>'
    : `<button class="mini" data-a="agenda" data-c="${c}" data-id="${esc(x.id)}">${x.agenda_data ? "Atualizar na Agenda" : "Pôr na Agenda"}</button>`;
}
async function toAgenda(c, x) {
  const vol = c === "voluntariado",
    ch = c === "eventos" && isChal(x),
    d = vol || ch ? x.prazo || (ch ? x.data_inicio : "") : x.data_inicio;
  if (!x || !d) return;
  if (!mcp) return toast("Agenda indisponível nesta visualização.");
  const title = vol
    ? `[CARREIRA] Prazo voluntariado: ${x.org}`
    : ch
      ? `[CARREIRA] Prazo ${x.tipo === "Hackathon" ? "hackathon" : "desafio"}: ${x.nome}`
      : `[CARREIRA] Evento tech: ${x.nome}`;
  if (
    !(await ask(
      `${x.agenda_id ? "Mover" : "Criar"} na sua Google Agenda: ${title}, dia ${br(d)}?`,
      x.agenda_id ? "Mover" : "Criar",
    ))
  )
    return;
  const times = { startTime: d + "T00:00:00", endTime: addDays(d, 1) + "T00:00:00", allDay: true },
    url = vol ? x.url : x.site;
  try {
    const r = await mcp.callTool(
      "Google Calendar",
      x.agenda_id ? "update_event" : "create_event",
      x.agenda_id
        ? { eventId: x.agenda_id, ...times, notificationLevel: "NONE" }
        : {
            summary: title,
            ...times,
            description: esc((vol ? x.acao : x.data_texto || "") + (url ? "\n" + url : "")).replace(/\n/g, "<br>"),
            overrideReminders: [{ method: "popup", minutes: 1440 }],
          },
    );
    await patch(c, x.id, { agenda_data: d, agenda_id: evId(r) || x.agenda_id || "" });
    toast("Está na sua Agenda");
  } catch (e) {
    toast(calErr(e));
  }
}
const whenTxt = (o) => (o.agendar_data ? br(o.agendar_data).slice(0, 5) + (o.agendar_hora ? " às " + o.agendar_hora : "") : "");
const passed = (o) => o.agendar_data && new Date(o.agendar_data + "T" + (o.agendar_hora || "23:59")) < new Date();
function suggest(date) {
  const s = date ? slots(D.metricas, "impressoes").filter((x) => x.d === dow(date) && x.n >= 3) : [];
  return s.length
    ? { h: String(FAIXAS[s[0].b][1]).padStart(2, "0") + ":30", why: "melhor faixa das suas métricas nesse dia" }
    : { h: "12:30", why: "padrão, ainda sem dados suficientes das suas métricas" };
}
const evId = (r) => {
  const p = r?.payload;
  return p?.id || p?.event?.id || "";
};
async function calendar(o) {
  if (!mcp) return { ok: false, msg: "Agenda indisponível nesta visualização." };
  const start = o.agendar_data + "T" + o.agendar_hora + ":00",
    e = new Date(start);
  e.setMinutes(e.getMinutes() + (o.evento_id && !o.evento_proprio ? 60 : 30));
  const end = iso(e) + "T" + String(e.getHours()).padStart(2, "0") + ":" + String(e.getMinutes()).padStart(2, "0") + ":00";
  const body = {
    summary: (o.zernio_id ? "[CONTEÚDO] LinkedIn (agendado no Zernio): " : "[CONTEÚDO] Postar no LinkedIn: ") + o.titulo,
    startTime: start,
    endTime: end,
    timeZone: "America/Sao_Paulo",
    colorId: "8",
    description: esc(o.linkedin + (o.primeiro_comentario ? "\n\n— 1º comentário —\n" + o.primeiro_comentario : "")).replace(
      /\n/g,
      "<br>",
    ),
    overrideReminders: [{ method: "popup", minutes: 30 }],
  };
  const times = { eventId: o.evento_id, startTime: start, endTime: end, timeZone: body.timeZone, notificationLevel: "NONE" };
  try {
    const r = await mcp.callTool(
      "Google Calendar",
      o.evento_id ? "update_event" : "create_event",
      o.evento_id ? (o.evento_proprio ? { ...body, ...times } : times) : body,
    );
    const id = evId(r) || o.evento_id || "";
    if (!o.evento_id && id) o.evento_proprio = true;
    return { ok: true, id };
  } catch (e) {
    return { ok: false, msg: calErr(e) };
  }
}
function draft(id, preset = {}, start = "linkedin", { preparar = false, salvar = false } = {}) {
  const o = {
    categoria: "novidade",
    status: "rascunho",
    titulo: "",
    linkedin: "",
    medium_titulo: "",
    medium: "",
    devto_titulo: "",
    devto_tags: "",
    devto: "",
    dia_sugerido: "",
    agendar_data: "",
    agendar_hora: "",
    evento_id: "",
    evento_proprio: false,
    url_publicado: "",
    primeiro_comentario: "",
    episodio: "",
    publicado_em: "",
    medium_status: "",
    medium_url: "",
    medium_data: "",
    devto_status: "",
    devto_url: "",
    devto_data: "",
    ...(id ? get("rascunhos", id) : preset),
  };
  o.linkedin_original ??= o.linkedin;
  const key = id || newId();
  let cur = start,
    calOn = true,
    preparando = preparar;
  const sig = () => assinaturaDaAprovacao(o);
  let approved = sig();
  const stored = () => save("rascunhos", key, { ...o, criado: o.criado || today(), editado: new Date().toISOString() });
  dlg.classList.add("wide");
  const v = (n) => $(`[name=${n}]`, dlg);
  const keep = () => dlg.querySelectorAll("[name]").forEach((e) => (o[e.name] = e.value));
  const snap = () => {
    keep();
    return JSON.stringify(
      Object.keys(o)
        .sort()
        .map((k) => [k, /_status$/.test(k) && !o[k] ? "rascunho" : String(o[k] ?? "")]),
    );
  };
  let base = "";
  const valid = () => {
    if (!o.titulo) {
      toast("Dê um título ao post.");
      return false;
    }
    return true;
  };
  const go = async (p, msg) => {
    keep();
    if (!valid()) return;
    const was = o.status;
    if (!["descartado"].includes(p.status))
      for (const [c, l] of [
        ["medium", "Medium"],
        ["devto", "dev.to"],
      ]) {
        if (o[c + "_status"] && !["rascunho", "cancelado"].includes(o[c + "_status"])) {
          const g = gaps(o[c], o[c + "_titulo"]);
          if (g.length) {
            o[c + "_status"] = "rascunho";
            const el = v(c + "_status");
            if (el) el.value = "rascunho";
            msg = l + " voltou pra rascunho, falta preencher: " + g[0].slice(0, 50);
          }
        }
      }
    if ((was === "aprovado" || was === "agendado") && sig() !== approved && !["publicado", "descartado"].includes(p.status)) {
      p = { status: "rascunho" };
      msg = "O texto ou o comentário mudou depois da aprovação. Voltou pra rascunho: aprove de novo.";
    }
    Object.assign(o, p);
    approved = sig();
    if (o.status === "agendado" || o.status === "publicado") o.linkedin_agendado = "";
    else if (was === "agendado" && !o.zernio_id) o.linkedin_agendado = whenTxt(o) || "data não anotada";
    if (await stored()) {
      const f = document.activeElement,
        keep_ = f?.name && dlg.contains(f) ? [f.name, f.selectionStart, f.selectionEnd, f.scrollTop] : null,
        y = dlg.scrollTop;
      frame();
      dlg.scrollTop = y;
      if (keep_) {
        const el = v(keep_[0]);
        if (el) {
          el.focus({ preventScroll: true });
          if (keep_[1] != null)
            try {
              el.setSelectionRange(keep_[1], keep_[2]);
            } catch {}
          el.scrollTop = keep_[3];
        }
      }
      toast(msg);
      return true;
    }
    return false;
  };
  /** Traz a área de agendamento para a vista, sem ela ter que procurar. */
  const mostrarAgendamento = () => {
    const area = $(".sched", dlg);
    area?.scrollIntoView({ block: "start" });
    $('[name="agendar_data"]', dlg)?.focus({ preventScroll: true });
  };
  function frame() {
    const st = o.status,
      passo = passoDaPauta(o),
      sg = suggest(o.agendar_data || planoDaPauta(o, D.importados).dia || today()),
      campos = camposDoAgendamento(o, D.importados, today(), sg.h),
      plano = planoDaPauta(o, D.importados);
    const linked = o.evento_id && !o.evento_proprio;
    const warns = [];
    if (o.linkedin_agendado && st !== "agendado" && st !== "publicado")
      warns.push(
        `A versão agendada no LinkedIn (${o.linkedin_agendado}) continua lá. Edite, remarque ou cancele no próprio LinkedIn.`,
      );
    if (o.evento_id && (st === "rascunho" || st === "descartado"))
      warns.push("O lembrete deste post continua na sua Google Agenda. Se ele não vale mais, apague por lá.");
    const sugestao = campos.doPlano ? "Horário do planejamento editorial." : `Sugestão ${sg.h}: ${sg.why}.`;
    const sched =
      st !== "aprovado" || !preparando
        ? ""
        : mcp
          ? zPanel(o, campos, sugestao, calOn)
          : `<div class="sched"><h3>Quando vai ao ar?</h3><div class="row"><input type="date" name="agendar_data" aria-label="Data" min="${today()}" value="${esc(campos.data)}"><input type="time" name="agendar_hora" aria-label="Horário" value="${esc(campos.hora)}"><button type="button" data-d="hora">Salvar horário e ${o.evento_id ? "mover" : "criar"} lembrete</button></div><div class="small muted">${sugestao} ${linked ? "Este post está ligado a um compromisso que já existia na sua Agenda: só o horário dele muda. O texto não vai junto e os avisos continuam os de antes." : "O lembrete entra na sua Google Agenda, avisa 30 min antes e leva o texto junto."}</div>${o.evento_id ? '<div><button type="button" class="mini" data-d="desvincular">Desvincular lembrete</button></div>' : ""}<div class="row"><button type="button" data-d="li">1. Copiar texto</button><a class="btnlink" href="https://www.linkedin.com/feed/" target="_blank" rel="noopener">2. Abrir o LinkedIn</a></div><div class="small muted">No LinkedIn: “Começar publicação”, cole, toque no relógio e escolha o mesmo horário. Depois volte e confirme aqui. O painel não publica por você.</div><div id="zconf" aria-live="polite"></div></div>`;
    const acao = acaoDaPauta(o, preparando);
    const principal = `<button type="button" class="gold principal" data-d="${
      {
        aceitar: "aceitar",
        aprovar: "aprovar",
        preparar: "preparar",
        confirmar: mcp ? "zagendar" : "agendei",
        conferir: o.zernio_id ? "zconferir" : "publiquei",
        metricas: "metricas",
        recuperar: "voltar",
      }[acao]
    }">${NOME_DA_ACAO[acao]}</button>`;
    const outras = [
      st === "aprovado" ? '<button type="button" data-d="voltar">Voltar pra rascunho</button>' : "",
      st === "agendado" ? '<button type="button" data-d="reabrir">Mudar horário ou texto</button>' : "",
      o.zernio_id && st === "agendado" ? '<button type="button" data-d="zcancelar">Cancelar agendamento</button>' : "",
      '<button type="button" data-d="copiar">Copiar texto da aba</button>',
      '<button type="button" data-d="gpt">Levar pro GPT</button>',
      ai ? '<button type="button" data-d="ia" id="ia">Reescrever com Claude</button>' : "",
      st !== "descartado"
        ? '<button type="button" class="danger" data-d="descartar">Descartar</button>'
        : '<button type="button" class="danger" data-d="excluir">Excluir</button>',
    ].join("");
    const resumo = {
      0: "Pauta sugerida. Aceite para revisar o texto.",
      1: "Revise o texto e aprove. Aprovar não agenda nada.",
      2: preparando
        ? "Texto aprovado. Confira data, horário e materiais, depois confirme o agendamento."
        : "Texto aprovado. Falta agendar.",
      3: `Agendado ${o.zernio_id ? "no Zernio" : "por fora"} para ${whenTxt(o)}. ${o.zernio_id ? "Para mudar, use “Mudar horário ou texto”." : "Se editar o texto aqui, atualize lá também."}`,
      4: "Publicado.",
    }[passo];
    const quando =
      passo === 0 || passo === 1
        ? `<label>Data planejada<input type="date" name="dia_sugerido" value="${esc(plano.dia)}"></label><label>Horário planejado<input type="time" name="hora_planejada" value="${esc(plano.hora)}"></label>`
        : "";
    const anexos = !mcp || passo < 1 || passo > 3 ? "" : zAnexos(o, passo === 3);
    open(`<h2>${id || o.criado ? "Seu post" : "Novo post"}</h2><ol class="passos" aria-label="Etapas do post">${PASSOS.map((x, n) => `<li class="${n < passo ? "done" : n === passo ? "now" : ""}"${n === passo ? ' aria-current="step"' : ""}>${x}</li>`).join("")}</ol>
  <p class="resumo">${esc(resumo || "Descartado. Recupere para voltar a trabalhar nele.")}</p>
  ${zWarns(o).join("")}
  ${warns.map((w) => `<div class="note">${esc(w)}</div>`).join("")}
  <div class="form">${field(["titulo", "Título"], o.titulo)}${field(["categoria", "Categoria", CATS], o.categoria)}${quando}${st === "publicado" ? field(["url_publicado", "Link publicado (https)"], o.url_publicado) : ""}</div>
  <div class="textos"><div class="barra"><div class="tabs" id="tb"></div><button type="button" class="mini" data-d="negrito" title="Selecione um trecho">𝗡𝗲𝗴𝗿𝗶𝘁𝗼</button></div><div id="gptbox" class="gptbox" hidden><p><b>Instrução copiada.</b> Cole no ChatGPT, copie a resposta inteira e cole aqui embaixo.</p><textarea id="gptin" rows="5" aria-label="Resposta do ChatGPT" placeholder="Cole aqui a resposta do ChatGPT"></textarea><div class="acts"><button type="button" class="gold" data-d="gptusar">Usar no rascunho</button><a class="btnlink" href="https://chatgpt.com/" target="_blank" rel="noopener">Abrir o ChatGPT</a></div></div><div id="ed"></div><details class="more"><summary>Prévia do texto</summary><div class="preview"><div class="who"><img src="${AVATAR}" alt=""><div>{{donoCompleto}}<div class="small muted">prévia do texto</div></div></div><div id="pv"></div></div></details></div>
  <section class="materiais" aria-label="Materiais"><h3>Materiais</h3>${anexos}<div id="mats">${ed.materiais(o)}</div></section>${sched}
  <div id="avancado">${ed.noPost(o)}</div>
  <details class="more outras"><summary>Mais opções</summary><div class="acts">${outras}</div></details>
  <div class="acts dock">${principal}<button type="button" data-d="salvar">Salvar</button></div>`);
    dlg.classList.add("wide");
    paint();
    ligarEditorial();
    v("categoria").onchange = () => {
      keep();
      paint();
      $("#mats", dlg).innerHTML = ed.materiais(o);
      $("#avancado", dlg).innerHTML = ed.noPost(o);
      ligarEditorial();
      ligarBotoes();
    };
    const ligarBotoes = () => dlg.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => run(b.dataset.d, b)));
    ligarBotoes();
    if ($("#zcal", dlg)) $("#zcal", dlg).onchange = (e) => (calOn = e.target.checked);
    base = snap();
    dlg.dirty = () => !!$("#tb", dlg) && snap() !== base;
    dlg.persist = () => go({}, "Salvo");
  }
  const ligarEditorial = () => ed.ligarPost(o, (p, msg) => go(p, msg));
  /** Aparece aberto quando faz parte da publicação; senão fica a um toque. */
  const comentario = (r, c) => {
    const campo = `<label class="wide">Primeiro comentário (link do projeto ou da demo)<textarea name="primeiro_comentario" rows="2">${esc(r.primeiro_comentario)}</textarea></label>`;
    return c === "projeto" || c === "artigo" || r.primeiro_comentario
      ? campo
      : `<details class="more wide"><summary>Primeiro comentário</summary>${campo}</details>`;
  };
  function paint() {
    const c = v("categoria").value,
      chs = c === "artigo" ? ["linkedin", "medium", "devto"] : c === "projeto" ? ["linkedin", "medium"] : ["linkedin"];
    if (!chs.includes(cur)) cur = "linkedin";
    $("#tb").innerHTML = chs
      .map((x) => {
        const n = gaps(o[x], x === "linkedin" ? o.primeiro_comentario : o[x + "_titulo"]).length;
        return `<button type="button" class="${x === cur ? "on" : ""}" data-ch="${x}">${{ linkedin: "LinkedIn", medium: "Medium", devto: "dev.to" }[x]}${n ? `<small title="trechos pra preencher">${n}</small>` : ""}</button>`;
      })
      .join("");
    $("#ed").innerHTML =
      `<div class="small" id="falta" aria-live="polite"></div><div class="form">${cur !== "linkedin" ? field([cur + "_titulo", "Título no " + (cur === "devto" ? "dev.to" : "Medium")], o[cur + "_titulo"]) : ""}${cur === "devto" ? field(["devto_tags", "Tags"], o.devto_tags) : ""}<label class="wide">Texto<textarea name="${cur}" rows="16">${esc(o[cur])}</textarea></label>${cur === "linkedin" ? comentario(o, c) : `${field([cur + "_data", "Dia de publicar neste canal", "date"], o[cur + "_data"] || o.dia_sugerido)}${field([cur + "_status", "Situação neste canal", CANAL], o[cur + "_status"] || "rascunho")}${field([cur + "_url", "Link publicado (https)"], o[cur + "_url"])}`}</div>${cur !== "linkedin" && o[cur + "_status"] !== "publicado" ? `<div class="acts">${o[cur + "_status"] === "cancelado" ? `<button type="button" class="mini" id="rv">Reativar ${cur === "devto" ? "dev.to" : "Medium"}</button><span class="small muted">Cancelado: não aparece no cronograma nem nas pendências. O texto continua aqui.</span>` : `<button type="button" class="mini" id="cn">Cancelar ${cur === "devto" ? "dev.to" : "Medium"}</button><span class="small muted">Só este canal. O LinkedIn não muda.</span>`}</div>` : ""}<div class="small muted" id="ct"></div>${cur === "linkedin" && /\[link[^\]\n]*medium[^\]\n]*\]/i.test(o.linkedin) ? `<div class="acts"><button type="button" class="mini" id="lm">Inserir link do Medium</button></div>` : ""}${cur === "linkedin" ? `<div class="acts">${c === ESP ? "" : `<button type="button" class="mini" id="num">Numerar como Episódio ${o.episodio || nextEp(key)}</button>`}<button type="button" class="mini" id="cpc">Copiar comentário</button></div>` : ""}`;
    const chg = async (st, msg) => {
      keep();
      const el = v(cur + "_status");
      if (el) el.value = st;
      o[cur + "_status"] = st;
      await go({}, msg);
    };
    if ($("#cn"))
      $("#cn").onclick = () =>
        chg("cancelado", (cur === "devto" ? "dev.to" : "Medium") + " cancelado. O LinkedIn continua como está.");
    if ($("#rv")) $("#rv").onclick = () => chg("rascunho", (cur === "devto" ? "dev.to" : "Medium") + " voltou pra rascunho.");
    if ($("#lm"))
      $("#lm").onclick = () => {
        keep();
        if (!/^https:\/\//i.test(o.medium_url)) return toast("Cole o link publicado na aba Medium primeiro.");
        const t = v("linkedin");
        t.value = t.value.replace(/\[link[^\]\n]*medium[^\]\n]*\]/gi, () => o.medium_url);
        t.dispatchEvent(new Event("input"));
        keep();
        $("#lm").remove();
      };
    if (cur === "linkedin") {
      if ($("#num"))
        $("#num").onclick = () => {
          const t = v("linkedin"),
            n = num(v("episodio").value) || nextEp(key);
          v("episodio").value = n;
          t.value = /\[N\]/.test(t.value)
            ? t.value.replace(/\[N\]/g, n)
            : /^Episódio \d+/.test(t.value)
              ? t.value.replace(/^Episódio \d+/, "Episódio " + n)
              : `Episódio ${n}: ${t.value}`;
          t.dispatchEvent(new Event("input"));
          keep();
          $("#num").textContent = "Numerar como Episódio " + n;
        };
      $("#cpc").onclick = () => {
        keep();
        copy(o.primeiro_comentario, v("primeiro_comentario"));
      };
    }
    const ta = v(cur),
      count = () => {
        const n = ta.value.length;
        $("#ct").textContent =
          fmt(n) + " caracteres" + (cur === "linkedin" ? " de 3.000" + (n > 3000 ? " — passou do limite" : "") : "");
        $("#pv").textContent = ta.value || "A prévia aparece aqui.";
        const extra = cur === "linkedin" ? v("primeiro_comentario") : v(cur + "_titulo"),
          g = gaps(ta.value, extra?.value),
          box = $("#falta"),
          key_ = g.join("|");
        if (box.dataset.k !== key_) {
          box.dataset.k = key_;
          box.innerHTML = g.length
            ? `<span>Falta preencher ${g.length} ${g.length > 1 ? "trechos" : "trecho"}. Próximo: <b>${esc(g[0].slice(0, 70))}</b></span><button type="button" class="mini primary" id="prox">Ir para o trecho</button>`
            : "";
          const p = $("#prox");
          if (p) p.onclick = jump;
        }
        const bt = $(`#tb [data-ch="${cur}"]`, dlg);
        if (bt) {
          let sm = $("small", bt);
          if (g.length) {
            if (!sm) {
              sm = document.createElement("small");
              bt.appendChild(sm);
            }
            sm.textContent = g.length;
          } else sm?.remove();
        }
      };
    let lastEl = null;
    const jump = () => {
      const list = [ta, cur === "linkedin" ? v("primeiro_comentario") : v(cur + "_titulo")]
        .filter(Boolean)
        .flatMap((el) => [...mask(el.value).matchAll(GAP)].map((m) => ({ el, a: m.index, b: m.index + m[0].length })));
      if (!list.length) return;
      const i = list.findIndex((x) => x.el === lastEl && x.el.selectionStart === x.a && x.el.selectionEnd === x.b),
        n = i >= 0 ? list[(i + 1) % list.length] : list.find((x) => x.el === ta && x.a >= ta.selectionStart) || list[0];
      lastEl = n.el;
      if (n.el.tagName === "TEXTAREA") reveal(n.el, n.a, n.b);
      else {
        n.el.focus();
        n.el.setSelectionRange(n.a, n.b);
      }
    };
    dlg.jump = jump;
    ta.oninput = count;
    const second = cur === "linkedin" ? v("primeiro_comentario") : v(cur + "_titulo");
    if (second) second.oninput = count;
    count();
    $("#tb")
      .querySelectorAll("button")
      .forEach(
        (b) =>
          (b.onclick = () => {
            keep();
            cur = b.dataset.ch;
            paint();
          }),
      );
  }
  async function run(a, btn) {
    keep();
    if (a.startsWith("z"))
      return zAction(a, btn, {
        o,
        key,
        go,
        stored,
        frame,
        approve: () => (approved = sig()),
        approved: () => sig() === approved,
      });
    if ((a === "descartar" || a === "excluir") && zLive(o))
      return toast("Este post está agendado no Zernio. Cancele o agendamento antes.");
    if (a === "gpt") {
      await copy(gptPrompt(o));
      const b = $("#gptbox", dlg);
      b.hidden = false;
      b.scrollIntoView({ block: "nearest" });
      return;
    }
    if (a === "gptusar") {
      const p = gptParse($("#gptin", dlg).value, cur),
        k = Object.keys(p);
      if (!k.length) return toast("Cole a resposta do ChatGPT primeiro.");
      k.forEach((x) => (o[x] = p[x]));
      $("#gptin", dlg).value = "";
      $("#gptbox", dlg).hidden = true;
      cur = p.linkedin ? "linkedin" : p[cur] ? cur : k[0].replace(/_.*/, "");
      paint();
      return toast("Texto no rascunho. Confira e salve.");
    }
    if (a === "salvar") return go({}, "Salvo");
    if (a === "preparar") {
      preparando = true;
      await go({}, "Confira data, horário e materiais.");
      return mostrarAgendamento();
    }
    if (a === "aceitar") {
      const sib = D.rascunhos.filter((q) => q.id !== key && isOpt(q) && q.dia_sugerido === o.dia_sugerido);
      if (sib.length && !(await zConfirm(impactoDasOutras(sib), "Aceitar e descartar as outras"))) return;
      if (!(await go({ escolhida: "sim" }, "Pauta aceita. Agora revise o texto."))) return;
      for (const q of sib) await patch("rascunhos", q.id, { status: "descartado", descartada_por: key });
      return;
    }
    if (a === "aprovar") {
      if (!o.linkedin.trim()) return toast("Escreva o texto do LinkedIn antes.");
      if (o.linkedin.length > 3000) return toast("O texto passou de 3.000 caracteres.");
      const g = gaps(o.linkedin, o.primeiro_comentario);
      if (g.length) return toast("Falta preencher no LinkedIn: " + g[0].slice(0, 50));
      const sib =
        isEsp(o) && o.dia_sugerido
          ? D.rascunhos.filter((q) => q.id !== key && isOpt(q) && q.dia_sugerido === o.dia_sugerido)
          : [];
      if (sib.length && !(await zConfirm(impactoDasOutras(sib), "Aprovar e descartar as outras"))) return;
      approved = sig();
      o.linkedin_aprovado = o.linkedin;
      let extra = "";
      const pend = ed.faltam(o);
      if (pend.length) extra += " Materiais pendentes: " + pend.map((f) => f.nome.toLowerCase()).join(", ") + ".";
      preparando = true;
      if (!(await go({ status: "aprovado" }, "Texto aprovado! Agora confira o agendamento." + extra))) return;
      for (const q of sib) await patch("rascunhos", q.id, { status: "descartado", descartada_por: key });
      return mostrarAgendamento();
    }
    if (a === "voltar") return go({ status: "rascunho" }, "Voltou pra rascunho");
    if (a === "reabrir") {
      return go(
        { status: "aprovado" },
        o.zernio_id
          ? "Mude o que quiser, aprove se mexer no texto e clique em Atualizar agendamento."
          : "Escolha o novo horário e atualize no LinkedIn.",
      );
    }
    if (a === "publiquei") {
      if (!(await zConfirm([`Só confirme se o post já está no ar (${whenTxt(o) || "sem data anotada"}).`], "Sim, já foi ao ar")))
        return;
      return go(
        { status: "publicado", publicado_em: o.agendar_data && o.agendar_data < today() ? o.agendar_data : today() },
        "Publicado! Depois registre as métricas.",
      );
    }
    if (a === "descartar") {
      const saved = get("rascunhos", key),
        prev = saved && { ...saved };
      if (!(await go({ status: "descartado" }, ""))) return;
      return toast(
        "Descartado",
        prev &&
          (async () => {
            const now = get("rascunhos", key);
            if (!now) return;
            const changed =
                now.linkedin !== prev.linkedin || (now.primeiro_comentario || "") !== (prev.primeiro_comentario || ""),
              st = changed && ["aprovado", "agendado"].includes(prev.status) ? "rascunho" : prev.status;
            await save("rascunhos", key, { ...now, status: st, linkedin_agendado: prev.linkedin_agendado || "" });
            if (dlg.open) {
              dlg.dirty = null;
              draft(key);
            }
            toast(st === prev.status ? "Voltou como estava" : "Voltou como rascunho, porque o texto mudou");
          }),
      );
    }
    if (a === "excluir") {
      if (await ask("Excluir este post de vez?")) remove("rascunhos", key);
      return;
    }
    if (a === "hora" || a === "agendei") {
      if (sig() !== approved) return go({}, "");
      if (!o.agendar_data || !o.agendar_hora) return toast("Escolha data e horário.");
      const t = new Date(o.agendar_data + "T" + o.agendar_hora),
        min = Date.now() + 10 * 60e3,
        max = new Date();
      max.setMonth(max.getMonth() + 3);
      if (t < min || t > max) return toast("Escolha um horário entre 10 minutos e 3 meses a partir de agora.");
      const when = o.agendar_data + " " + o.agendar_hora;
      const remind = async () => {
        const r = await calendar(o);
        if (r.ok) {
          o.evento_id = r.id;
          o.evento_quando = r.id ? when : "";
        }
        return r;
      };
      if (a === "agendei") {
        let extra = o.evento_id ? "" : " Sem lembrete na Agenda.";
        if (o.evento_id && o.evento_quando !== when) {
          btn.disabled = true;
          const r = await remind();
          extra = r.ok ? " Lembrete atualizado." : " O lembrete NÃO foi movido: " + r.msg;
        }
        return go({ status: "agendado", dia_sugerido: o.agendar_data }, "Anotado como agendado 🌙" + extra);
      }
      btn.disabled = true;
      btn.textContent = "Salvando lembrete…";
      await stored();
      const r = await remind();
      o.dia_sugerido = o.agendar_data;
      await stored();
      frame();
      return toast(
        !r.ok
          ? "Horário salvo. " + r.msg
          : r.id
            ? "Horário salvo e lembrete na Agenda"
            : "Lembrete criado, mas não guardei o vínculo. Se mudar o horário, apague o antigo na Agenda.",
      );
    }
    if (a === "desvincular") {
      Object.assign(o, { evento_id: "", evento_proprio: false, evento_quando: "" });
      await stored();
      frame();
      return toast("Desvinculado. O compromisso antigo continua na Agenda até você apagar.");
    }
    if (a === "copiar" || a === "li") return copy(a === "li" ? o.linkedin : v(cur).value, v(a === "li" ? "linkedin" : cur));
    if (a === "comentario") return copy(o.primeiro_comentario, v("primeiro_comentario"));
    if (a === "negrito") {
      const t = v(cur),
        x = t.selectionStart,
        y = t.selectionEnd;
      if (x === y) return toast("Selecione um trecho primeiro.");
      t.setRangeText(bold(t.value.slice(x, y)), x, y);
      t.dispatchEvent(new Event("input"));
      return;
    }
    if (a === "metricas") {
      if (valid() && (await stored()))
        edit("metricas", null, {
          rascunho_id: key,
          titulo: o.titulo,
          categoria: o.categoria,
          subtipo: o.subtipo || "",
          url: o.url_publicado,
          data: o.publicado_em || o.agendar_data || today(),
          hora: o.agendar_hora,
        });
      return;
    }
    if (a === "ia") {
      const ch = cur,
        base = o[ch] || o.linkedin || o.titulo;
      btn.disabled = true;
      btn.textContent = "Escrevendo…";
      try {
        const r = await ai(
          `Reescreva em português do Brasil o texto abaixo para ${ch === "linkedin" ? (o.categoria === ESP ? "um post espontâneo de LinkedIn: 1 a 4 frases curtas (uma dica técnica pode ser um pouco maior), português do Brasil informal, humor, ironia e autodeboche permitidos, sem 'Episódio', sem hashtag, sem chamada para ação, sem moral nem pergunta no fim, sem frases de efeito empilhadas, sem fórmula 'não é X, é Y', e preservando as palavras dela" : "um post de LinkedIn (até 2500 caracteres, tom solto, bem-humorado e conversado, sem cara de IA, abertura em série tipo 'Episódio N:', palavras-chave em negrito Unicode)") : ch === "medium" ? "um artigo do Medium em Markdown" : "um artigo do dev.to em Markdown"}. Categoria: ${o.categoria}. Título: ${o.titulo}. Não invente fatos, números nem experiências pessoais; onde faltar vivência, escreva [conta aqui: ...]. Responda só com o texto.${examples(key)}\n\n${base}`,
        );
        if (v(ch)) {
          v(ch).value = r.text;
          v(ch).dispatchEvent(new Event("input"));
        }
        o[ch] = r.text;
        toast("Pronto. Revise antes de aprovar.");
      } catch (e) {
        toast(e.code === "rate_limited" ? "Muitos pedidos. Tente daqui a pouco." : "Claude não respondeu agora.");
      }
      btn.disabled = false;
      btn.textContent = "Reescrever com Claude";
    }
  }
  frame();
  if (salvar) go({}, "Pauta aceita. Agora revise o texto.");
  else if (preparando && o.status === "aprovado") mostrarAgendamento();
}
function shut() {
  dlg.dirty = null;
  dlg.oncancel?.();
  dlg.close();
}
function tryClose() {
  if (!dlg.dirty?.()) return shut();
  let w = $("#unsaved", dlg);
  if (!w) {
    w = document.createElement("div");
    w.id = "unsaved";
    w.className = "note";
    w.setAttribute("role", "alert");
    w.innerHTML =
      '<b>Tem mudança sem salvar.</b><div class="acts"><button type="button" class="primary" id="u-save">Salvar e fechar</button><button type="button" class="danger" id="u-drop">Fechar sem salvar</button><button type="button" id="u-back">Continuar editando</button></div>';
    $(".dlg", dlg).prepend(w);
    $("#u-drop", w).onclick = shut;
    $("#u-back", w).onclick = () => w.remove();
    $("#u-save", w).onclick = async () => {
      const p = dlg.persist;
      w.remove();
      if (await p()) shut();
    };
  }
  w.scrollIntoView({ block: "nearest" });
  $("#u-save", w).focus();
}
dlg.addEventListener("click", (e) => {
  if (e.target.closest("[data-x]")) tryClose();
});
dlg.addEventListener("close", () => {
  if (T.parentNode === dlg) document.body.appendChild(T);
});
dlg.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    e.preventDefault();
    tryClose();
  }
});
dlg.addEventListener("cancel", (e) => {
  if (dlg.dirty?.()) {
    e.preventDefault();
    tryClose();
  }
});
addEventListener("beforeunload", (e) => {
  if (dlg.open && dlg.dirty?.()) e.preventDefault();
});

/* ---------- componentes ---------- */
const match = (o) => !q || norm(Object.values(o).join(" ")).includes(q);
const arte = (k, c = "gato", alt = "") =>
  ARTE[k]
    ? `<img class="${c}" src="${ARTE[k]}" alt="${alt}">`
    : `<img class="${c} lt" src="${ARTE[k + "L"]}" alt="${alt}"><img class="${c} dk" src="${ARTE[k + "D"]}" alt="${alt}">`;
const empty = (m) => `<div class="empty">${arte("duvida")}<span>${m}</span></div>`;
const sel = (k, label, opts) =>
  `<select data-f="${k}" aria-label="${label}"><option value="">${label}: tudo</option>${opts.map((o) => `<option${F[k] === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
const uniq = (a, k) => [...new Set(a.map((x) => x[k]).filter(Boolean))].sort();
const act = (a, c, id, l, cls = "") =>
  `<button class="mini ${cls}" data-a="${a}" data-c="${c}" data-id="${esc(id)}">${l}</button>`;
const stTag = (s) => (s && s !== "novo" ? `<span class="tag ${s === "salvo" ? "blue" : ""}">${esc(s)}</span>` : "");
const SUBT = {
  Pauta: "O que vai ao ar e quando. Nada é publicado sem a sua aprovação.",
  Radar: "Pautas e ideias pra escolher. Gostou de uma? Toque em “Virar rascunho”.",
  Eventos: "Marque “Quero ir” e o prazo aparece no Resumo da semana.",
  Agentes: "Quem trabalha pra você, o que fez e se deu certo.",
  "Resumo da semana": "Tudo que importa dos próximos 7 dias, pra fechar a semana em 5 minutos.",
};
const head = (t, extra = "") =>
  `<div class="head${SUBT[t] ? " comsub" : ""}"><h1>${t}</h1><span class="sp"></span>${extra}</div>${SUBT[t] ? `<p class="muted small sub">${SUBT[t]}</p>` : ""}`;
const triage = (c, x) =>
  `<div class="acts">${act("draft", c, x.id, "Virar rascunho")}${act(x.status === "salvo" ? "unsave" : "save", c, x.id, x.status === "salvo" ? "Remover dos salvos" : "Salvar")}${act("drop", c, x.id, "Descartar")}${act("edit", c, x.id, "Editar")}${c === "projetos" ? "" : act("edideia", c, x.id, noBanco(x) ? "Planejamento" : "Levar pro banco")}</div>`;
const STALE = 14;
const NEWS = 7;
const oldNews = (x) =>
  x.tipo !== "repertorio" && /^\d{4}-\d{2}-\d{2}$/.test(x.publicado || "") && x.publicado <= addDays(today(), -NEWS);
const stale = (x) =>
  !noBanco(x) &&
  (x.status || "novo") === "novo" &&
  ((!!(x.semana || x.criado) && (x.semana || x.criado) < addDays(today(), -STALE)) || oldNews(x));
const nu = (u) =>
  String(u || "")
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
function usedSet() {
  const s = new Set();
  D.rascunhos
    .filter((r) => r.status !== "descartado")
    .forEach((r) => {
      [r.linkedin, r.medium, r.devto, r.primeiro_comentario, r.origem, r.url_publicado].forEach((t) => {
        (String(t || "").match(/https?:\/\/[^\s)<>"']+/g) || []).forEach((u) => s.add(nu(u)));
      });
    });
  return s;
}
const live = (a) => {
  const U = usedSet(),
    eff = (x) => (x._c && x.url && (x.status || "novo") !== "descartado" && U.has(nu(x.url)) ? "usado" : x.status);
  return a.filter((x) => (F.status ? eff(x) === F.status : x.status !== "descartado" && eff(x) !== "usado")).filter(match);
};
const fresh = (a) => live(a).filter((x) => F.status || F.old || q || !stale(x));
const byWeek = (a, b) =>
  String(b.semana || b.criado || "").localeCompare(String(a.semana || a.criado || "")) || num(b.relevancia) - num(a.relevancia);
const card = {
  topicos: (x) =>
    `<article class="card item"><div><span class="tag blue">${esc(x.categoria || "tech")}</span>${hotTag(x)}${x.relevancia ? `<span class="tag">relevância ${esc(x.relevancia)}/5</span>` : ""}${stTag(x.status)}</div><h3>${esc(x.titulo)}</h3><p>${esc(x.resumo)}</p>${x.porque ? `<p class="muted"><b>Pra você:</b> ${esc(x.porque)}</p>` : ""}<div class="small muted">${esc(x.fonte)} ${x.publicado ? "· " + br(x.publicado) : ""} ${link(x.url)}</div>${triage("topicos", x)}</article>`,
  ideias: (x) =>
    `<article class="card item"><div><span class="tag blue">${esc({ repertorio: "repertório" }[x.tipo] || x.tipo)}</span>${hotTag(x)}${stTag(x.status)}</div><h3>${esc(x.titulo)}</h3><p>${esc(x.resumo)}</p>${x.gancho ? `<p class="muted"><b>Gancho:</b> ${esc(x.gancho)}</p>` : ""}<div class="small muted">${esc(x.fonte)}${x.publicado ? ", " + br(x.publicado) : ""} ${link(x.url)}</div>${x.tipo !== "repertorio" && x.publicado && x.publicado < addDays(x.semana || x.criado || today(), -14) ? `<div><span class="tag warn">notícia com mais de 2 semanas</span></div>` : ""}${triage("ideias", x)}</article>`,
  projetos: (x) =>
    `<article class="card item"><div><span class="tag blue">${fmt(num(x.commits_7d))} commits em 7 dias</span>${x.vale_medium === "sim" ? '<span class="tag good">vale Medium</span>' : ""}${stTag(x.status)}</div><h3>${esc(x.repo)}</h3><p>${esc(x.resumo)}</p>${x.angulo ? `<p class="muted"><b>Ideia de post:</b> ${esc(x.angulo)}</p>` : ""}<div class="small muted">Último commit ${br(x.ultimo_commit)} ${link(x.url, "Ver repositório")}</div>${triage("projetos", x)}</article>`,
  voluntariado: (x) =>
    `<article class="card item"><div><span class="tag ${x.status === "aberta" ? "good" : x.status === "encerrada" ? "bad" : "warn"}">${esc(x.status)}</span><span class="tag">${esc(x.modalidade)}</span><span class="tag">${esc(volSetor(x))}</span>${x.meu_status ? `<span class="tag blue">${esc(dropped(x) ? "descartada" : x.meu_status)}</span>` : ""}</div><h3>${esc(x.acao)}</h3><div><b>${esc(x.org)}</b> <span class="muted">${esc(x.local)}</span></div><p>${esc(x.resumo)}</p><div class="small muted">${x.prazo ? "Prazo " + br(x.prazo) + " · " : ""}${x.verificado ? "verificado em " + br(x.verificado) + " · " : ""}${link(x.url, "Ver vaga")}</div><div class="acts">${dropped(x) ? act("vrest", "voluntariado", x.id, "Restaurar") : act("interest", "voluntariado", x.id, "Tenho interesse") + agBtn("voluntariado", x, x.prazo) + act("vdrop", "voluntariado", x.id, "Descartar")}${act("edit", "voluntariado", x.id, "Editar")}</div></article>`,
  notas: (x) =>
    `<article class="card item"><div>${x.fixada === "sim" ? '<span class="tag blue">fixada</span>' : ""}${String(x.tags || "")
      .split(",")
      .filter((t) => t.trim())
      .map((t) => `<span class="tag">${esc(t.trim())}</span>`)
      .join(
        "",
      )}</div><p>${esc(x.texto)}</p><div class="small muted">${br(x.criado)} ${link(x.url, "Abrir link")}</div><div class="acts">${act("pin", "notas", x.id, x.fixada === "sim" ? "Desafixar" : "Fixar")}${act("draft", "notas", x.id, "Virar rascunho")}${act("edit", "notas", x.id, "Editar")}</div></article>`,
};
const list = (c, a, msg) => (a.length ? `<div class="grid">${a.map(card[c]).join("")}</div>` : empty(msg));

/* ---------- métricas ---------- */
const inter = (m) => num(m.reacoes) + num(m.comentarios) + num(m.reposts) + num(m.salvamentos) + num(m.envios);
const sum = (a, f) => a.reduce((t, x) => t + (typeof f === "function" ? f(x) : num(x[f])), 0);
const inRange = (m, from, to) => m.data >= from && m.data <= to;
const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"],
  FAIXAS = [
    ["00–06", 0, 6],
    ["06–09", 6, 9],
    ["09–12", 9, 12],
    ["12–15", 12, 15],
    ["15–18", 15, 18],
    ["18–21", 18, 21],
    ["21–24", 21, 24],
  ];
const dow = (s) => (new Date(s + "T12:00:00").getDay() + 6) % 7;
const band = (h) => FAIXAS.findIndex((f) => parseInt(h, 10) >= f[1] && parseInt(h, 10) < f[2]);
const METS = {
  impressoes: ["Impressões", (m) => num(m.impressoes)],
  alcance: ["Alcance", (m) => num(m.alcance)],
  seguidores_novos: ["Seguidores novos", (m) => num(m.seguidores_novos)],
  interacoes: ["Interações", inter],
};
function kpis(days) {
  const t = today(),
    from = days ? addDays(t, 1 - days) : "0000",
    cur = D.metricas.filter((m) => mod(m) && inRange(m, from, t)),
    prev = days ? D.metricas.filter((m) => mod(m) && inRange(m, addDays(from, -days), addDays(from, -1))) : [];
  const rate = (a) => (sum(a, "impressoes") ? sum(a, inter) / sum(a, "impressoes") : 0);
  const k = (l, v, p, f = fmt) => {
    let d = "",
      c = "";
    if (days && prev.length && p) {
      const r = (v - p) / p;
      c = r > 0 ? "up" : r < 0 ? "down" : "";
      d = (r > 0 ? "▲ " : r < 0 ? "▼ " : "") + pct(Math.abs(r)) + " vs. período anterior";
    } else d = days ? "sem base de comparação" : "todo o histórico";
    return `<div class="card kpi"><span>${l}</span><b>${cur.length ? f(v) : "—"}</b><div class="delta ${c}">${d}</div></div>`;
  };
  return `<div class="kpis">${k("Posts medidos", cur.length, prev.length)}${k("Impressões", sum(cur, "impressoes"), sum(prev, "impressoes"))}${k("Alcance (soma por post)", sum(cur, "alcance"), sum(prev, "alcance"))}${k("Seguidores novos", sum(cur, "seguidores_novos"), sum(prev, "seguidores_novos"))}${k("Taxa de engajamento", rate(cur), rate(prev), pct)}${k(
    "Comentários de outras pessoas",
    sum(cur, (m) => Math.max(0, num(m.comentarios) - num(m.comentarios_proprios))),
    sum(prev, (m) => Math.max(0, num(m.comentarios) - num(m.comentarios_proprios))),
  )}${k(
    "Salvamentos e compartilhamentos",
    sum(cur, (m) => num(m.salvamentos) + num(m.reposts)),
    sum(prev, (m) => num(m.salvamentos) + num(m.reposts)),
  )}${k("Visitas ao perfil", sum(cur, "visitas_perfil"), sum(prev, "visitas_perfil"))}</div>`;
}
function slots(a, key) {
  const g = {};
  a.forEach((m) => {
    const b = band(m.hora);
    if (!m.data || b < 0) return;
    const k = dow(m.data) + "-" + b;
    (g[k] ??= []).push(METS[key][1](m));
  });
  return Object.entries(g)
    .map(([k, v]) => {
      const [d, b] = k.split("-").map(Number);
      return { d, b, n: v.length, avg: v.reduce((x, y) => x + y, 0) / v.length };
    })
    .sort((x, y) => y.avg - x.avg || y.n - x.n);
}
function heat(a, key) {
  const s = slots(a, key),
    max = Math.max(1, ...s.map((x) => x.avg));
  let h = `<div class="scroll"><div class="heat"><div></div>${DIAS.map((d) => `<div><b>${d}</b></div>`).join("")}`;
  FAIXAS.forEach((f, b) => {
    h += `<div class="muted">${f[0]}</div>`;
    DIAS.forEach((d, i) => {
      const x = s.find((y) => y.d === i && y.b === b);
      if (!x) h += `<div class="c" aria-label="${d} ${f[0]}: sem posts"></div>`;
      else {
        const o = 0.15 + (0.85 * x.avg) / max,
          t = `${d} ${f[0]}h\nMédia de ${METS[key][0].toLowerCase()}: ${fmt(x.avg)}\n${x.n} post(s)`;
        h += `<div style="background:rgba(var(--heat),${o.toFixed(2)});color:${o > 0.55 ? "#fff" : "var(--ink)"};font-weight:700" tabindex="0" data-tip="${esc(t)}">${fmt(x.avg)}</div>`;
      }
    });
  });
  return (
    h +
    `</div></div><div class="small muted" style="margin-top:6px">Mais escuro ou intenso = média maior. Célula vazia = nenhum post nesse horário.</div>`
  );
}
function bestList(a, key) {
  const s = slots(a, key).slice(0, 3);
  return s.length
    ? `<div class="rows">${s.map((x, i) => `<div><b>${i + 1}º</b><div class="t"><b>${DIAS[x.d]}, ${FAIXAS[x.b][0]}h</b><div class="small muted">média ${fmt(x.avg)} · ${x.n} post(s) ${x.n < 3 ? '<span class="tag warn">amostra pequena</span>' : ""}</div></div></div>`).join("")}</div>`
    : empty("Registre posts com data e horário para descobrir seus melhores horários.");
}
function bars(a, field, key) {
  const g = {};
  a.forEach((m) => (g[m[field] || "outro"] ??= []).push(METS[key][1](m)));
  const r = Object.entries(g)
      .map(([k, v]) => [k, v.reduce((x, y) => x + y, 0) / v.length, v.length])
      .sort((x, y) => y[1] - x[1]),
    max = Math.max(1, ...r.map((x) => x[1]));
  return r.length
    ? r
        .map(
          ([k, v, n]) =>
            `<div class="hbar" data-tip="${esc(k)}: média ${fmt(v)} em ${n} post(s)"><span>${esc(k)}</span><div><i style="width:${(v / max) * 100}%"></i></div><em>${fmt(v)} <small>(${n})</small></em></div>`,
        )
        .join("")
    : empty("Sem dados.");
}
function timeline(a, key) {
  const s = [...a].filter((m) => m.data).sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora));
  if (!s.length) return empty("O gráfico aparece quando você registrar o primeiro post.");
  const W = 900,
    H = 220,
    L = 48,
    vals = s.map(METS[key][1]),
    max = Math.max(1, ...vals),
    step = (W - L - 8) / s.length,
    bw = Math.min(28, Math.max(2, step - 2));
  let g = "";
  [0, 0.5, 1].forEach((p) => {
    const y = H - 24 - p * (H - 40);
    g += `<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${fmt(max * p)}</text>`;
  });
  s.forEach((m, i) => {
    const h = (vals[i] / max) * (H - 40),
      x = L + i * step + (step - bw) / 2,
      y = H - 24 - h,
      r = Math.min(4, bw / 2, h);
    g += `<path d="M${x},${H - 24}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${H - 24}Z" fill="var(--s1)"/><rect x="${L + i * step}" y="10" width="${step}" height="${H - 34}" fill="transparent" data-tip="${esc(m.titulo + "\n" + br(m.data) + " " + (m.hora || "") + "\n" + METS[key][0] + ": " + fmt(vals[i]))}"/>`;
    if (i % Math.ceil(s.length / 10) === 0)
      g += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${esc(m.data.slice(8))}/${esc(m.data.slice(5, 7))}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${METS[key][0]} por post">${g}</svg>`;
}
const CSVK = S.metricas.f.map((f) => f[0]);
function toCSV() {
  const c = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[";\n,]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return "\ufeff" + [CSVK.join(";"), ...D.metricas.map((m) => CSVK.map((k) => c(m[k])).join(";"))].join("\n");
}
function parseCSV(t) {
  t = t.replace(/^\ufeff/, "");
  const f = t.split("\n")[0],
    sep = (f.match(/;/g) || []).length >= (f.match(/,/g) || []).length ? ";" : ",";
  const rows = [];
  let r = [],
    c = "",
    quote = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quote) {
      if (ch === '"') {
        if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else quote = false;
      } else c += ch;
    } else if (ch === '"') quote = true;
    else if (ch === sep) {
      r.push(c);
      c = "";
    } else if (ch === "\n") {
      r.push(c);
      rows.push(r);
      r = [];
      c = "";
    } else if (ch !== "\r") c += ch;
  }
  if (c || r.length) {
    r.push(c);
    rows.push(r);
  }
  return rows;
}
function importCSV() {
  open(
    `<h2>Importar métricas (CSV)</h2><p class="muted">Primeira linha com os nomes das colunas. Obrigatórias: titulo, data (AAAA-MM-DD ou DD/MM/AAAA), hora (HH:MM). Colunas aceitas:<br><code style="overflow-wrap:anywhere">${CSVK.join("; ")}</code></p><input type="file" id="file" accept=".csv,text/csv"><textarea id="csv" rows="9" placeholder="titulo;data;hora;impressoes;alcance"></textarea><div class="acts"><button class="primary" id="go">Importar</button><button data-x>Cancelar</button></div>`,
  );
  $("#file").onchange = async (e) => {
    if (e.target.files[0]) $("#csv").value = await e.target.files[0].text();
  };
  $("#go").onclick = async () => {
    const rows = parseCSV($("#csv").value.trim());
    const h = (rows.shift() || []).map((x) => norm(x.trim()).replace(/ /g, "_"));
    if (!["titulo", "data", "hora"].every((k) => h.includes(k))) return toast("Faltam as colunas titulo, data e hora.");
    let ok = 0,
      bad = 0;
    $("#go").disabled = true;
    for (const r of rows) {
      const o = {};
      h.forEach((k, i) => {
        if (CSVK.includes(k)) o[k] = (r[i] || "").trim();
      });
      const m = (o.data || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) o.data = m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
      if (/^\d:/.test(o.hora)) o.hora = "0" + o.hora;
      if (!o.titulo || !/^\d{4}-\d{2}-\d{2}$/.test(o.data) || !/^\d{2}:\d{2}/.test(o.hora)) {
        bad++;
        continue;
      }
      S.metricas.f.forEach(([k, , t]) => {
        if (t === "number" && o[k]) o[k] = num(o[k].replace(/\./g, "").replace(",", "."));
      });
      o.categoria = o.categoria || "outro";
      o.formato = o.formato || "texto";
      const old = D.metricas.find((x) => norm(x.titulo) === norm(o.titulo) && x.data === o.data && x.hora === o.hora);
      if (await save("metricas", old ? old.id : newId(), { ...(old || {}), ...o })) ok++;
      else bad++;
      await new Promise((s) => setTimeout(s, db ? 120 : 0));
    }
    dlg.close();
    toast(`${ok} importado(s)${bad ? `, ${bad} ignorado(s)` : ""}`);
  };
}
async function download(filename, data) {
  if (dl) {
    try {
      await dl.save({ filename, data });
      return;
    } catch (e) {
      if (e.code === "user_declined") return;
    }
  }
  open(
    `<h2>${esc(filename)}</h2><p class="muted">Copie o conteúdo abaixo.</p><textarea rows="14">${esc(data)}</textarea><div class="acts"><button data-x>Fechar</button></div>`,
  );
}
async function analyze() {
  const b = $("#analisar");
  if (!D.metricas.length) return toast("Registre métricas primeiro.");
  b.disabled = true;
  b.textContent = "Analisando…";
  try {
    const rows = [...D.metricas]
      .filter((m) => m.data)
      .sort((a, b) => String(b.data).localeCompare(String(a.data)))
      .slice(0, 80)
      .map((m) => ({
        t: m.titulo,
        c: m.categoria,
        f: m.formato,
        d: m.data,
        dia: DIAS[dow(m.data)],
        h: m.hora,
        imp: m.impressoes,
        alc: m.alcance,
        seg: m.seguidores_novos,
        int: inter(m),
      }));
    const r = await ai(
      `Você analisa métricas do LinkedIn de uma desenvolvedora. Em português do Brasil, direto, até 180 palavras, texto simples sem markdown: melhores dias e horários, o que teve mais alcance, e 3 testes para as próximas semanas. Use só os dados, diga quando a amostra for pequena e não afirme causa. Dados: ${JSON.stringify(rows)}`,
    );
    await save("insights", "manual", { texto: r.text, semana: today() });
    toast("Análise salva");
  } catch (e) {
    toast("Claude não respondeu agora.");
  }
  if (b) {
    b.disabled = false;
    b.textContent = "Analisar com Claude";
  }
}

/* ---------- textos por data e canal ---------- */
const CH = { linkedin: "LinkedIn", medium: "Medium", devto: "dev.to" };
const channels = (r) =>
  r.categoria === "artigo"
    ? ["medium", "devto", "linkedin"]
    : r.categoria === "projeto" && r.medium
      ? ["medium", "linkedin"]
      : ["linkedin"];
function deliveries(list) {
  return list
    .filter((r) => r.status !== "descartado" && !isOpt(r))
    .flatMap((r) =>
      channels(r)
        .filter((c) => c === "linkedin" || r[c + "_status"] !== "cancelado")
        .map((c) => {
          const li = c === "linkedin";
          return {
            r,
            c,
            date: (li ? r.agendar_data || r.publicado_em : r[c + "_data"]) || r.dia_sugerido || "",
            time: li ? r.agendar_hora || "" : "",
            st: (li ? r.status : r[c + "_status"]) || "rascunho",
            text: r[c] || "",
            title: li ? r.titulo : r[c + "_titulo"] || r.titulo,
          };
        }),
    )
    .sort(
      (a, b) =>
        (a.date || "9999").localeCompare(b.date || "9999") ||
        String(a.r.id).localeCompare(String(b.r.id)) ||
        ["medium", "devto", "linkedin"].indexOf(a.c) - ["medium", "devto", "linkedin"].indexOf(b.c),
    );
}
const dayName = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? DIAS[dow(d)] + ", " + br(d).slice(0, 5) : "Sem data");
function schedule(a) {
  const all = deliveries(a),
    shown = F.pub ? all : all.filter((x) => x.st !== "publicado");
  const days = [...new Set(shown.map((x) => x.date))];
  return `<div class="card" style="margin-bottom:14px"><div class="head"><h2>O que sai onde e quando</h2><span class="sp"></span><button class="mini" data-a="pubs">${F.pub ? "Esconder" : "Ver"} publicados</button><button class="mini" data-a="textos">Baixar todos os textos</button></div>${
    days
      .map(
        (d) =>
          `<h3 style="margin:14px 0 2px">${dayName(d)}</h3><div class="rows">${shown
            .filter((x) => x.date === d)
            .map((x) => {
              const g = gaps(x.text, x.c === "linkedin" ? x.r.primeiro_comentario : "").length;
              return `<div class="deliv"><span class="tag blue">${CH[x.c]}${x.time ? " · " + esc(x.time) : ""}</span><div class="t"><b>${esc(x.title)}</b><div><span class="tag ${x.st === "publicado" ? "good" : x.st === "agendado" ? "gold" : ""}">${esc(x.st)}</span>${!x.text.trim() ? '<span class="tag bad">sem texto</span>' : g ? `<span class="tag warn">falta preencher ${g}</span>` : ""}<span class="small muted">${fmt(x.text.length)} caracteres</span></div></div><button class="mini" data-a="texto" data-id="${esc(x.r.id)}" data-canal="${x.c}">Abrir texto</button><button class="mini" data-a="copiartexto" data-id="${esc(x.r.id)}" data-canal="${x.c}">Copiar</button></div>`;
            })
            .join("")}</div>`,
      )
      .join("") || empty("Nenhum texto pendente.")
  }</div>`;
}
let PC = { v: "semana", a: "" };
try {
  if (localStorage.getItem("pcv") === "mes") PC.v = "mes";
} catch {}
const mIso = (y, m, d) => iso(new Date(y, m, d, 12));
const rngT = (s, e) => `${+s.slice(8)} ${MESC[+s.slice(5, 7) - 1]} a ${+e.slice(8)} ${MESC[+e.slice(5, 7) - 1]} ${e.slice(0, 4)}`;
function pcRange() {
  const a = PC.a || today();
  if (PC.v === "semana") {
    const s = addDays(a, -dow(a)),
      e = addDays(s, 6);
    return { from: s, to: e, title: rngT(s, e) };
  }
  const y = +a.slice(0, 4),
    m = +a.slice(5, 7) - 1,
    f = mIso(y, m, 1),
    l = mIso(y, m + 1, 0);
  return { from: addDays(f, -dow(f)), to: addDays(l, 6 - dow(l)), title: MESES[m] + " de " + y, month: m };
}
function pcMove(n) {
  const a = PC.a || today();
  if (!n) {
    PC.a = "";
    return;
  }
  if (PC.v === "semana") PC.a = addDays(a, 7 * n);
  else {
    const y = +a.slice(0, 4),
      m = +a.slice(5, 7) - 1;
    PC.a = mIso(y, m + n, 1);
  }
}
function delivRow(x) {
  const g = gaps(x.text, x.c === "linkedin" ? x.r.primeiro_comentario : "").length;
  return `<div class="deliv"><span class="tag blue">${CH[x.c]}${x.time ? " · " + esc(x.time) : ""}</span><div class="t"><b>${esc(x.title || "Sem título")}</b><div><span class="tag ${x.st === "publicado" ? "good" : x.st === "agendado" ? "gold" : ""}">${esc(x.st)}</span>${isEsp(x.r) ? '<span class="tag blue">espontânea</span>' : ""}${!x.text.trim() ? '<span class="tag bad">sem texto</span>' : g ? `<span class="tag warn">falta preencher ${g}</span>` : ""}<span class="small muted">${fmt(x.text.length)} caracteres</span></div></div><button class="mini" data-a="texto" data-id="${esc(x.r.id)}" data-canal="${x.c}">Abrir texto</button><button class="mini" data-a="copiartexto" data-id="${esc(x.r.id)}" data-canal="${x.c}">Copiar</button></div>`;
}
function pchip(x) {
  const g = gaps(x.text, x.c === "linkedin" ? x.r.primeiro_comentario : "").length,
    warn = !x.text.trim() || g;
  return `<button type="button" class="cchip ${x.st === "publicado" ? "pub" : x.st === "agendado" ? "ag" : x.st === "aprovado" ? "ap" : ""}${isEsp(x.r) ? " esp" : ""}${x.r.adiado && !["publicado", "agendado"].includes(x.st) ? " adiada" : ""}" data-a="texto" data-id="${esc(x.r.id)}" data-canal="${x.c}" title="${esc(x.title || "")} · ${CH[x.c]} · ${esc(x.st)}"><b>${CH[x.c]}${x.time ? " " + esc(x.time) : ""}</b> ${x.r.adiado && !["publicado", "agendado"].includes(x.st) ? "<i>adiada</i> " : ""}${esc(x.title || "Sem título")}${warn ? ' <span role="img" aria-label="falta texto ou trecho a preencher">⚠</span>' : ""}</button>`;
}
function postCal(a) {
  const all = deliveries(a),
    r = pcRange(),
    by = {};
  all.forEach((x) => {
    (by[x.date] = by[x.date] || []).push(x);
  });
  Object.values(by).forEach((l) =>
    l.sort(
      (p, q) =>
        (p.time || "99").localeCompare(q.time || "99") ||
        ["medium", "devto", "linkedin"].indexOf(p.c) - ["medium", "devto", "linkedin"].indexOf(q.c),
    ),
  );
  const days = [];
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) days.push(d);
  const t = today(),
    und = by[""] || [],
    wk = PC.v === "semana",
    ex = ed.extras();
  const cells = days
    .map((d) => {
      const L = by[d] || [],
        out = r.month != null && +d.slice(5, 7) - 1 !== r.month,
        lab = +d.slice(8) + (wk || +d.slice(8) === 1 ? " " + MESC[+d.slice(5, 7) - 1] : "");
      return `<div class="cday${d === t ? " today" : ""}${out ? " out" : ""}" data-a="pcdia" data-id="${d}"><button type="button" class="dnum" data-a="pcdia" data-id="${d}"><span class="wdl">${DIAS[dow(d)]}</span>${lab}</button>${L.map(pchip).join("")}${(ex[d] || []).join("")}${L.length || ex[d] ? `<span class="cdots">${L.length + (ex[d]?.length || 0)}</span>` : ""}</div>`;
    })
    .join("");
  const any = all.some((x) => x.date >= r.from && x.date <= r.to) || days.some((d) => ex[d]);
  return `<div class="card" style="margin-bottom:14px"><div class="head"><h2>Calendário de posts</h2><span class="sp"></span><div class="seg" role="group" aria-label="Período">${[
    ["semana", "Semana"],
    ["mes", "Mês"],
  ]
    .map(([k, l]) => `<button type="button" data-a="pcv" data-id="${k}" aria-pressed="${PC.v === k}">${l}</button>`)
    .join(
      "",
    )}</div><button class="mini" data-a="pcprev" aria-label="${wk ? "Semana anterior" : "Mês anterior"}">‹</button><button class="mini" data-a="pchoje">Hoje</button><button class="mini" data-a="pcnext" aria-label="${wk ? "Próxima semana" : "Próximo mês"}">›</button><button class="mini" data-a="textos">Baixar todos os textos</button></div>
 <div class="ctitle">${r.title}</div><div class="cgrid ${wk ? "semana" : "mes"}">${DIAS.map((d) => `<div class="chd">${d}</div>`).join("")}${cells}</div>
 <div class="small muted clegend"><span class="lg pub"></span>publicado <span class="lg ag"></span>agendado <span class="lg ap"></span>aprovado <span class="lg"></span>rascunho · tracejado = espontânea · ⚠ falta texto · ◇ pauta planejada · ⚗ experimento · ★ marco · ✕ cancelada</div>${any ? "" : '<p class="muted small">Nada neste período. Use ‹ › pra navegar.</p>'}
 ${und.length ? `<h3 style="margin:16px 0 2px">Sem data</h3><div class="rows">${und.map(delivRow).join("")}</div>` : ""}</div>`;
}
function allTexts() {
  return (
    "# Textos por data e canal\n\n" +
    deliveries(D.rascunhos)
      .map(
        (x) =>
          `## ${dayName(x.date)} · ${CH[x.c]}${x.time ? " · " + x.time : ""} · ${x.st}\n\n**${x.title}**${x.c === "devto" && x.r.devto_tags ? "\nTags: " + x.r.devto_tags : ""}\n\n${x.text || "(sem texto)"}${x.c === "linkedin" && x.r.primeiro_comentario ? "\n\nPrimeiro comentário: " + x.r.primeiro_comentario : ""}`,
      )
      .join("\n\n---\n\n") +
    "\n"
  );
}

/* ---------- agenda semanal (Google Agenda) ---------- */
const TZ = "America/Sao_Paulo";
const GCOL = {
  1: ["Lavanda", "#8c9eff", 1],
  2: ["Verde-claro", "#57dca0", 1],
  3: ["Uva", "#a32cc4", 0],
  4: ["Flamingo", "#ff8fa3", 1],
  5: ["Banana", "#ffd02e", 1],
  6: ["Tangerina", "#ff7a29", 1],
  7: ["Pavão", "#17b8f0", 1],
  8: ["Grafite", "#5f6673", 0],
  9: ["Mirtilo", "#4553d6", 0],
  10: ["Manjericão", "#0b7a45", 0],
  11: ["Tomate", "#d81b3c", 0],
};
const RAMOS = {
  ESPIRITUAL: ["10", "⛪"],
  FÍSICO: ["6", "🏋️‍♀️"],
  SAÚDE: ["2", "🩺"],
  ESTUDO: ["7", "📚"],
  CARREIRA: ["9", "🚀"],
  CONTEÚDO: ["8", "✍️"],
  TRABALHO: ["8", "💼"],
  PROJETO: ["3", "🛠️"],
  AUTOCUIDADO: ["4", "💅"],
  ORGANIZAÇÃO: ["5", "🗓️"],
  PESSOAL: ["11", "💖"],
};
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"],
  CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const wd = (d) => new Date(d + "T12:00:00").getDay();
const curWeek = () => addDays(today(), -wd(today()));
const weekDays = (s) => Array.from({ length: 8 }, (_, i) => addDays(s, i));
const ramoOf = (s) => {
  const m = String(s || "").match(/^\s*\[([^\]]+)\]/),
    k = m ? norm(m[1]) : "";
  return Object.keys(RAMOS).find((r) => norm(r) === k) || "";
};
const core = chaveTitulo;
const summaryOf = (titulo, ramo) => {
  const t = String(titulo || "").trim();
  if (t.startsWith("[") || !RAMOS[ramo]) return t;
  return `[${ramo}] ${/^\p{Extended_Pictographic}/u.test(t) ? t : RAMOS[ramo][1] + " " + t}`;
};
const colorStyle = (id) => {
  const c = GCOL[id] || ["Padrão", "#3f8cff", 1];
  return `--c:${c[1]};--t:${c[2] ? "#071425" : "#fff"}`;
};
let CAL = { week: "", events: [], state: "off", err: null, at: 0 },
  calOff = null,
  calWeek = "",
  SEL = {};
function parseEvents(r) {
  let p = r?.payload;
  if (typeof p === "string")
    try {
      p = JSON.parse(p);
    } catch {}
  if (!p || typeof p !== "object") throw { code: "upstream_error" };
  return (p.events || p.items || [])
    .filter((e) => e && e.status !== "cancelled")
    .map((e) => {
      const all = !!e.start?.date,
        s = String(e.start?.dateTime || e.start?.date || ""),
        f = String(e.end?.dateTime || e.end?.date || "");
      let last = all ? addDays(f.slice(0, 10) || s.slice(0, 10), -1) : f.slice(0, 10) || s.slice(0, 10);
      if (!all && last > s.slice(0, 10) && f.slice(11, 16) === "00:00") last = addDays(last, -1);
      if (last < s.slice(0, 10)) last = s.slice(0, 10);
      return {
        id: String(e.id || ""),
        title: String(e.summary || "(sem título)"),
        all,
        date: s.slice(0, 10),
        last,
        start: all ? "" : s.slice(11, 16),
        end: all ? "" : f.slice(11, 16),
        color: String(e.colorId || ""),
        location: String(e.location || ""),
        link: String(e.htmlLink || ""),
        recurring: !!e.recurringEventId,
        free: e.transparency === "transparent" || e.availability === "AVAILABILITY_FREE",
      };
    })
    .filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date));
}
const weekInput = (s) => ({
  startTime: s + "T00:00:00",
  endTime: addDays(s, 8) + "T00:00:00",
  timeZone: TZ,
  orderBy: "startTime",
  pageSize: 250,
});
const DENIED = [
  "needs_reauth",
  "server_not_connected",
  "server_not_found",
  "selection_required",
  "not_in_manifest",
  "blocked_by_policy",
  "approval_required",
  "not_granted",
  "capability_disabled",
  "capability_removed",
  "consent_required",
];
function gotEvents(week, r) {
  CAL = { week, events: parseEvents(r), state: "ok", err: null, at: r?.cache?.storedAt || Date.now() };
}
function failed(week, e) {
  const keep = !DENIED.includes(e?.code) && CAL.week === week && CAL.events.length;
  CAL = { week, events: keep ? CAL.events : [], state: keep ? "ok" : "error", err: e, at: keep ? CAL.at : 0, stale: true };
}
function watchWeek(week) {
  if (!mcp) {
    CAL = { week, events: [], state: "off", err: null, at: 0 };
    return;
  }
  if (CAL.week === week && calOff) return;
  calOff?.();
  calOff = null;
  if (CAL.week !== week || CAL.state !== "ok") CAL = { week, events: [], state: "loading", err: null, at: 0 };
  const on = (ev) => {
    if (CAL.week !== week) return;
    try {
      if (ev.type === "data") gotEvents(week, ev.result);
      else failed(week, ev.error);
    } catch (e) {
      failed(week, e);
    }
    later();
  };
  if (mcp.watchTool) calOff = mcp.watchTool("Google Calendar", "list_events", weekInput(week), on, { refetchInterval: 300000 });
  else {
    calOff = () => {};
    reload(week).then(later);
  }
}
async function reload(week) {
  try {
    const r = await mcp.callTool("Google Calendar", "list_events", weekInput(week), { cache: { refresh: true } });
    if (CAL.week !== week) return false;
    gotEvents(week, r);
    return true;
  } catch (e) {
    if (CAL.week === week) failed(week, e);
    return false;
  }
}
async function afterWrite() {
  try {
    await mcp.invalidate?.("Google Calendar", "list_events");
  } catch {}
  await reload(CAL.week);
  render();
  pxLoad(true);
}
const readErr = (e) =>
  e?.code === "approval_required" || e?.code === "consent_required"
    ? "O painel precisa da sua autorização pra ler a Agenda."
    : {
        needs_reauth: "Reconecte o Google Agenda nas configurações do Claude.",
        server_not_connected: "Conecte o Google Agenda nas configurações do Claude.",
        not_in_manifest: "A Agenda não foi liberada para este painel.",
        blocked_by_policy: "A Agenda está bloqueada para este painel.",
      }[e?.code] || "Não consegui ler sua Agenda agora.";
const onDay = (d) =>
  allEvents()
    .filter((e) => e.date <= d && e.last >= d)
    .sort((a, b) => (a.start || "").localeCompare(b.start || ""));
const chip = (e, d) =>
  `<button type="button" class="ev" style="${colorStyle(e.color)}" data-a="${e.copia ? "evcopia" : e.outra ? "evento2" : "evento"}" data-id="${esc(e.id)}"><time>${e.all ? "dia todo" : esc(e.start + (e.end ? " – " + e.end : ""))}</time><b>${esc(e.title.replace(/^\s*\[[^\]]*\]\s*/, ""))}</b>${e.outra ? "<small>agenda {{agenda2Rotulo}}</small>" : ramoOf(e.title) ? `<small>${ramoOf(e.title).toLowerCase()}</small>` : ""}</button>`;
const calState = () =>
  CAL.state === "loading"
    ? '<div class="note" role="status">Buscando sua semana no Google Agenda…</div>'
    : CAL.state === "off"
      ? '<div class="note">A Agenda só aparece abrindo o painel logada no Claude, com o Google Agenda conectado.</div>'
      : CAL.state === "error"
        ? `<div class="note" role="alert">${readErr(CAL.err)}${usaCopia() ? ` <b>Enquanto isso, esta é a cópia de ${hm(copiaAgenda().em)}</b>, só pra consulta. Pode faltar o que mudou depois.` : ""}<div class="acts"><button type="button" class="primary" data-a="recarregar">${DENIED.includes(CAL.err?.code) && /approval|consent/.test(CAL.err.code) ? "Autorizar a Agenda" : "Tentar de novo"}</button></div></div>`
        : "";
const dayTitle = (d) => `${SEMANA[wd(d)][0].toUpperCase() + SEMANA[wd(d)].slice(1)}, ${br(d).slice(0, 5)}`;
function weekView(week) {
  const t = today();
  return `<div class="wk">${weekDays(week)
    .map(
      (d, i) =>
        `<section class="wday d${i} ${d === t ? "now" : ""}"><header><b>${SEMANA[wd(d)]}</b><span>${d.slice(8)}</span><button type="button" data-a="novoev" data-id="${d}" aria-label="Adicionar em ${dayTitle(d)}">+</button></header><div>${
          onDay(d)
            .map((e) => chip(e, d))
            .join("") || `<p>${CAL.state === "ok" ? "Livre" : ""}</p>`
        }</div></section>`,
    )
    .join("")}</div>`;
}
function agendaPage() {
  const week = calWeek || curWeek(),
    end = addDays(week, 7);
  return `<section class="diva"><div><h1>Minha semana</h1><p>De domingo ${br(week).slice(0, 5)} a domingo ${br(end).slice(0, 5)}${CAL.state === "ok" ? `, ${CAL.events.length} compromisso${CAL.events.length === 1 ? "" : "s"}` : ""}</p></div><div class="nav"><button type="button" data-a="semana" data-id="-7" aria-label="Semana anterior">‹</button><button type="button" data-a="semana" data-id="0">Esta semana</button><button type="button" data-a="semana" data-id="7" aria-label="Próxima semana">›</button></div></section>
 ${ivPanel()}<div class="head"><span class="sp"></span><button type="button" class="mini" data-a="recarregar">Atualizar</button><a class="btnlink" href="https://calendar.google.com/calendar/u/0/r/week" target="_blank" rel="noopener">Abrir o Google Agenda</a></div>${calState()}${weekView(week)}`;
}
function todayAgenda() {
  if (!mcp) return "";
  const t = today(),
    mine = CAL.week === curWeek() && CAL.state === "ok";
  if (!mine && !usaCopia()) return CAL.state === "error" ? calState() : "";
  const l = onDay(t);
  return `${usaCopia() ? calState() : ""}<section class="card hojeag"><div class="head"><h2>Sua agenda hoje</h2><span class="sp"></span><a class="small" href="#agenda">ver a semana</a></div>${l.length ? `<div class="line">${l.map((e) => chip(e, t)).join("")}</div>` : '<p class="muted">Nada marcado pra hoje.</p>'}</section>`;
}
const eventArgs = (x) => ({
  summary: x.summary,
  ...(x.inicio
    ? { startTime: x.date + "T" + x.inicio + ":00", endTime: x.date + "T" + (x.fim || "23:59") + ":00" }
    : { startTime: x.date + "T00:00:00", endTime: addDays(x.date, 1) + "T00:00:00", allDay: true }),
  timeZone: TZ,
  ...(RAMOS[x.ramo] ? { colorId: RAMOS[x.ramo][0] } : {}),
  ...(x.local ? { location: x.local } : {}),
});
const pause = (ms) => new Promise((z) => setTimeout(z, ms));
function eventDialog(id, date) {
  const e = id ? CAL.events.find((x) => x.id === id) : null;
  if (id && !e) return toast("Esse compromisso mudou. Atualize a agenda.");
  if (!mcp) return toast("Agenda indisponível nesta visualização.");
  const multi = e && e.last !== e.date,
    timed = !e || (!e.all && !multi),
    cur = e ? e.color : "11";
  open(`<h2>${e ? "Compromisso" : "Novo na agenda"}</h2>${e?.recurring ? '<div class="note">Esse faz parte de uma série. O que você mudar aqui vale só pra esta data.</div>' : ""}<form id="evf"><div class="form"><label class="wide">Nome<input name="titulo" maxlength="200" value="${esc(e ? e.title : "")}" required></label>${
    e
      ? ""
      : `<label>Tipo<select name="ramo">${Object.keys(RAMOS)
          .map((r) => `<option value="${r}"${r === "PESSOAL" ? " selected" : ""}>${r.toLowerCase()}</option>`)
          .join("")}</select></label>`
  }<label>Cor<select name="cor">${e && !e.color ? '<option value="" selected>padrão da agenda</option>' : ""}${!e ? '<option value="" selected>a cor do tipo</option>' : ""}${Object.entries(
    GCOL,
  )
    .map(([k, c]) => `<option value="${k}"${e && k === cur ? " selected" : ""}>${c[0]}</option>`)
    .join(
      "",
    )}</select></label>${multi ? `<p class="wide muted small">Vai de ${br(e.date)} a ${br(e.last)}. Pra mudar as datas, use o Google Agenda.</p>` : `<label>Dia<input type="date" name="data" required value="${esc(e ? e.date : date)}"></label>`}${timed ? `<label>Começa<input type="time" name="inicio" value="${esc(e?.start || "")}"></label><label>Termina<input type="time" name="fim" value="${esc(e?.end || "")}"></label>` : ""}<label class="wide">Onde<input name="local" maxlength="200" value="${esc(e?.location || "")}"></label></div>
 <div class="acts dock"><button class="primary" id="evs">${e ? "Salvar na agenda" : "Criar na agenda"}</button>${e && !e.all && !multi ? "" : ""}${e ? link(e.link, "Abrir no Google") : ""}${e ? '<button type="button" class="danger" id="evd">Apagar</button>' : ""}</div></form>`);
  const f = $("#evf"),
    vals = () => Object.fromEntries(new FormData(f)),
    base = JSON.stringify(vals());
  dlg.dirty = () => f.isConnected && JSON.stringify(vals()) !== base;
  dlg.persist = async () => {
    f.requestSubmit();
    return false;
  };
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    const v = vals(),
      titulo = v.titulo.trim();
    if (!titulo) return toast("Dê um nome.");
    let ini = v.inicio || "",
      fim = v.fim || "";
    if (timed && fim && !ini) return toast("Coloque o horário de começo.");
    if (timed && ini && !fim) {
      const m = Math.min(+ini.slice(0, 2) * 60 + +ini.slice(3) + 60, 1439);
      fim = String((m / 60) | 0).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
    }
    if (timed && ini && fim <= ini && !(e && e.end === fim && e.start === ini))
      return toast("O fim precisa ser depois do começo.");
    const when = () =>
      ini
        ? { startTime: v.data + "T" + ini + ":00", endTime: v.data + "T" + fim + ":00" }
        : { startTime: v.data + "T00:00:00", endTime: addDays(v.data, 1) + "T00:00:00", allDay: true };
    let tool, args;
    if (!e) {
      tool = "create_event";
      const x = { summary: summaryOf(titulo, v.ramo), date: v.data, inicio: ini, fim, ramo: v.ramo, local: v.local.trim() };
      args = { ...eventArgs(x), ...(v.cor ? { colorId: v.cor } : {}) };
    } else {
      tool = "update_event";
      args = { eventId: e.id, notificationLevel: "NONE" };
      if (titulo !== e.title) args.summary = titulo;
      if (v.cor && v.cor !== e.color) args.colorId = v.cor;
      if (v.local.trim() !== e.location) args.location = v.local.trim();
      if (!multi && (v.data !== e.date || (timed && (ini !== e.start || fim !== e.end)))) {
        if (timed && !ini) return toast("Coloque o horário de começo.");
        Object.assign(args, when(), { timeZone: TZ });
      }
      if (Object.keys(args).length === 2) {
        dlg.close();
        return;
      }
    }
    const b = $("#evs");
    if (b.disabled) return;
    b.disabled = true;
    b.textContent = "Salvando…";
    try {
      await mcp.callTool("Google Calendar", tool, args);
      dlg.dirty = null;
      dlg.close();
      toast("Salvo na agenda");
      await afterWrite();
    } catch (err) {
      b.disabled = false;
      b.textContent = "Tentar de novo";
      toast(calErr(err));
      if (!DENIED.includes(err.code)) await afterWrite();
    }
  };
  if ($("#evd"))
    $("#evd").onclick = async () => {
      if (!(await ask(`Apagar “${e.title}” de ${br(e.date)} da sua Google Agenda?`, "Apagar da agenda"))) return;
      try {
        await mcp.callTool("Google Calendar", "delete_event", { eventId: e.id, notificationLevel: "NONE" });
        toast("Apagado da agenda");
      } catch (err) {
        toast(calErr(err));
      }
      await afterWrite();
    };
}
/* ================= vagas ================= */
/* D.vagas tem documentos soltos e "lotes" ({itens:[...]}, vindos do painel antigo). O documento solto vale mais que o do lote. */
let VC = { src: null, list: [] };
function vagas() {
  if (VC.src !== D.vagas || VC.n !== D.vagas.length) {
    const m = new Map();
    D.vagas.filter((x) => Array.isArray(x.itens)).forEach((l) => l.itens.forEach((v) => v?.id && m.set(v.id, v)));
    D.vagas.filter((x) => !Array.isArray(x.itens)).forEach((v) => m.set(v.id, v));
    VC = { src: D.vagas, n: D.vagas.length, list: [...m.values()] };
  }
  return VC.list;
}
const vaga = (id) => vagas().find((x) => x.id === id);
async function vpatch(id, p) {
  const { id: _, ...o } = vaga(id) || {};
  const ok = await save("vagas", id, { ...o, ...p, atualizado: new Date().toISOString() });
  if (!db) {
    VC.src = null;
    render();
  }
  return ok;
}
const RETDIAS = 30;
const semRet = (v) => semRetorno(v, today());
const MINHA = CONFIG.minhaStack.rotulo,
  STACKS = [MINHA, "Node, React e afins", "IA, Python e dados", "Outras"];
const MINHA_RE = new RegExp(CONFIG.minhaStack.regex);
const vstack = (v) => ({ minha: MINHA, js: STACKS[1], ia: STACKS[2], outras: STACKS[3] })[classificarStack(v, MINHA_RE)];
const VT = {
  responder: [
    "Responder",
    (v) =>
      v.resposta_status === "responder" || (v.status === "pendente" && (v.prazo || v.resposta_em || "") >= addDays(today(), -7)),
  ],
  novas: ["Vagas novas", (v) => v.status === "avaliar"],
  andamento: ["Candidaturas", (v) => ["candidatada", "em_processo", "pendente"].includes(v.status) && !semRet(v)],
  semret: ["Sem retorno", (v) => semRet(v)],
  fim: ["Encerradas", (v) => ["encerrada", "descartada"].includes(v.status)],
};
let vtab = "",
  vmax = 24;
try {
  vtab = localStorage.getItem("vagasAba") || "";
} catch {}
const VL = {
  avaliar: "nova",
  pendente: "falta algo seu",
  candidatada: "enviada",
  em_processo: "em processo",
  encerrada: "encerrada",
  descartada: "descartada",
};
const vdate = (v) => v.resposta_em || v.candidatada_em || v.analisada || "";
const vsort = {
  responder: (a, b) => String(a.prazo || "9").localeCompare(String(b.prazo || "9")),
  novas: (a, b) => String(b.analisada || "").localeCompare(String(a.analisada || "")) || num(b.nota) - num(a.nota),
  andamento: (a, b) =>
    (b.status === "em_processo") - (a.status === "em_processo") || String(vdate(b)).localeCompare(String(vdate(a))),
  semret: (a, b) => String(vdate(b)).localeCompare(String(vdate(a))),
  fim: (a, b) => String(b.encerrada_em || b.analisada || "").localeCompare(String(a.encerrada_em || a.analisada || "")),
};
const days = (d) => Math.round((new Date(today()) - new Date(d)) / 864e5);
const vbusca = (v) =>
  "https://www.google.com/search?q=" +
  encodeURIComponent(
    [/n[ãa]o informad/i.test(v.empresa || "") ? "" : v.empresa, v.cargo, "vaga"]
      .filter(Boolean)
      .join(" ")
      .replace(/\([^)]*\)/g, "")
      .replace(/\s+/g, " "),
  );
function vagaCard(v) {
  const k = v.status,
    rep = v.resposta_status === "responder",
    d = vdate(v),
    n = d ? days(d) : 0;
  return `<article class="card item vaga"><div>${num(v.nota) ? `<span class="tag ${num(v.nota) >= 80 ? "good" : "gold"}">${num(v.nota)}% a ver</span>` : ""}${k === "avaliar" ? `<span class="tag ${vstack(v) === MINHA ? "blue" : ""}">${vstack(v)}</span>` : `<span class="tag ${k === "em_processo" ? "good" : k === "pendente" ? "warn" : ""}">${esc(vlab(v))}</span>`}${v.origem === "{{pauteiro}}" ? '<span class="tag">{{pauteiro}}</span>' : ""}${v.prazo && ["pendente", "em_processo"].includes(k) ? `<span class="tag warn">prazo ${br(v.prazo).slice(0, 5)}</span>` : ""}</div>
 <h3>${esc(cargoOk(v.cargo))}</h3><div class="small muted">${esc(v.empresa || "Empresa não informada")}${v.local ? ", " + esc(v.local) : ""}</div>
 ${v.detalhe ? `<p class="small"><b>${rep || k === "pendente" ? "O que fazer: " : "Situação: "}</b>${esc(v.detalhe)}</p>` : ""}${v.resumo ? `<p class="small">${esc(v.resumo)}</p>` : ""}${v.lacunas ? `<p class="small"><b>O que falta: </b>${esc(v.lacunas)}</p>` : ""}${k === "avaliar" && !v.link ? `<p class="small"><b>Como se candidatar: </b>${esc(v.descricao || "o link não veio no e-mail do {{pauteiro}}.")}</p>` : ""}${v.motivo && v.motivo !== EXP && ["encerrada", "descartada"].includes(k) ? `<p class="small muted">${esc(v.motivo)}</p>` : ""}
 ${rep && v.resposta_texto ? `<div class="resp"><b class="small">Resposta pronta${v.resposta_idioma ? ` em ${esc(v.resposta_idioma)}` : ""}</b><p>${esc(v.resposta_texto)}</p></div>` : ""}
 <div class="small muted">${d ? (k === "avaliar" ? "encontrada " : "desde ") + br(d).slice(0, 5) + (k === "candidatada" && n > 14 ? `, ${n} dias sem retorno` : "") : ""}${v.link && k === "avaliar" ? `, abre em ${esc(host(v.link))}` : ""}</div>
 <div class="acts">${rep ? `<button class="mini gold" data-a="vcopia" data-id="${esc(v.id)}">Copiar resposta</button>${link(v.email_link, "Abrir e-mail").replace("<a ", '<a class="btnlink" ')}<button class="mini" data-a="vresp" data-id="${esc(v.id)}">Já respondi</button>` : ""}${k === "avaliar" ? `${link(v.link || vbusca(v), v.link ? "Ver vaga" : "Procurar a vaga").replace("<a ", '<a class="btnlink" ')}<button class="mini" data-a="vexp" data-id="${esc(v.id)}">Expirou</button><button class="mini primary" data-a="vcv" data-id="${esc(v.id)}">Currículo no GPT</button><button class="mini" data-a="vst" data-k="candidatada" data-id="${esc(v.id)}">Já me candidatei</button><button class="mini" data-a="vst" data-k="descartada" data-id="${esc(v.id)}">Não quero</button>` : !rep ? link(v.link, "Ver vaga") : ""}${k === "candidatada" || k === "pendente" ? `<button class="mini" data-a="vst" data-k="em_processo" data-id="${esc(v.id)}">Me responderam</button>` : ""}${["candidatada", "em_processo", "pendente"].includes(k) ? `<button class="mini" data-a="vst" data-k="encerrada" data-id="${esc(v.id)}">Encerrar</button>` : ""}${["encerrada", "descartada"].includes(k) ? `<button class="mini" data-a="vst" data-k="avaliar" data-id="${esc(v.id)}">Recuperar</button>` : ""}<button class="mini" data-a="edit" data-c="vagas" data-id="${esc(v.id)}">Editar</button></div></article>`;
}
const cargoOk = cargoLegivel;
const EXP = "Vaga expirada",
  vlab = (v) => (v.status === "descartada" && v.motivo === EXP ? "expirada" : VL[v.status] || v.status);
const VORD = {
  "Minha stack primeiro": (a, b) =>
    (vstack(b) === MINHA) - (vstack(a) === MINHA) || num(b.nota) - num(a.nota) || vsort.novas(a, b),
  "Mais compatíveis": (a, b) => num(b.nota) - num(a.nota) || vsort.novas(a, b),
  "Mais recentes": (a, b) => vsort.novas(a, b),
};
const vfil = (v) =>
  (!F.vstk || vstack(v) === F.vstk) &&
  (!F.vfit || num(v.nota) >= parseInt(F.vfit)) &&
  (!F.vori || (v.origem === "{{pauteiro}}" ? "{{pauteiro}}" : "Outras fontes") === F.vori) &&
  (!F.vlnk || (v.link ? "Com link" : "Sem link") === F.vlnk) &&
  (!F.vsit || vlab(v) === F.vsit);
const VDICA = {
  responder: "Quem está esperando algo de você.",
  novas: "Olhe, adapte o currículo e marque o que fez. O que não interessar, tire da lista.",
  andamento: "Candidaturas dos últimos 30 dias e tudo que está em processo.",
  semret: "Enviadas há mais de 30 dias sem resposta. Se alguém responder, o agente traz de volta.",
  fim: "Histórico do que já terminou.",
};
function vagasPage() {
  const all = vagas().filter(match),
    g = Object.fromEntries(Object.entries(VT).map(([k, [, f]]) => [k, all.filter(f)]));
  const cur = VT[vtab] ? vtab : g.responder.length ? "responder" : "novas",
    base = g[cur],
    l = base.filter(vfil).sort(cur === "novas" ? VORD[F.vord] || VORD["Minha stack primeiro"] : vsort[cur]),
    old = cur === "novas" ? l.filter((v) => v.analisada && days(v.analisada) > 21).length : 0;
  const msg = {
    responder: "Ninguém esperando resposta sua.",
    novas: "Nenhuma vaga nova. O agente lê o e-mail do {{pauteiro}} todo dia.",
    andamento: "Nenhuma candidatura em andamento.",
    semret: "Nenhuma candidatura parada há mais de 30 dias.",
    fim: "Nada por aqui.",
  }[cur];
  return (
    head("Vagas", `<button class="gold" data-a="edit" data-c="vagas">+ Vaga</button>`) +
    `<div class="seg rtabs" role="group" aria-label="Vagas por etapa">${Object.entries(VT)
      .map(
        ([k, [n]]) =>
          `<button type="button" data-a="vtab" data-id="${k}" aria-pressed="${k === cur}">${n} <small>${g[k].length}</small></button>`,
      )
      .join("")}</div><p class="muted small evnote">${VDICA[cur]}</p>${
      base.length < 4
        ? ""
        : filtros(
            (cur === "novas"
              ? `<select data-f="vord" aria-label="Ordem">${Object.keys(VORD)
                  .map((o) => `<option${(F.vord || "Minha stack primeiro") === o ? " selected" : ""}>${o}</option>`)
                  .join("")}</select>`
              : "") +
              sel("vstk", "Tecnologia", STACKS) +
              (cur === "novas"
                ? sel("vfit", "Compatibilidade", ["80% ou mais", "70% ou mais"]) +
                  sel("vori", "Origem", ["{{pauteiro}}", "Outras fontes"]) +
                  sel("vlnk", "Link", ["Com link", "Sem link"])
                : "") +
              (cur === "andamento"
                ? sel("vsit", "Situação", ["enviada", "em processo", "falta algo seu"])
                : cur === "fim"
                  ? sel("vsit", "Situação", ["encerrada", "descartada", "expirada"])
                  : "") +
              limpa("vstk", "vfit", "vori", "vlnk", "vsit") +
              `<span class="small muted">${l.length} de ${base.length}</span>`,
          )
    }${old ? `<div class="note">${old} dessas apareceram há mais de 3 semanas e podem já ter fechado. <button class="mini" data-a="vlimpa">Tirar as antigas</button></div>` : ""}${l.length ? `<div class="grid">${l.slice(0, vmax).map(vagaCard).join("")}</div>${l.length > vmax ? `<div class="acts" style="margin-top:14px"><button data-a="vmais">Ver mais (${l.length - vmax})</button></div>` : ""}` : empty(base.length ? "Nenhuma vaga com esses filtros." : msg)}`
  );
}
const ST_DATE = { candidatada: "candidatada_em", em_processo: "resposta_em", encerrada: "encerrada_em" };
async function vstatus(id, k) {
  const v = vaga(id);
  if (!v) return;
  const was = {
    status: v.status,
    candidatada_em: v.candidatada_em || "",
    resposta_em: v.resposta_em || "",
    encerrada_em: v.encerrada_em || "",
    resposta_status: v.resposta_status || "",
  };
  const p = { status: k };
  if (k === "avaliar" && v.motivo === EXP) {
    p.motivo = "";
    was.motivo = EXP;
  }
  if (ST_DATE[k] && !v[ST_DATE[k]]) p[ST_DATE[k]] = today();
  if (["encerrada", "descartada"].includes(k) && v.resposta_status === "responder") p.resposta_status = "";
  if (await vpatch(id, p))
    toast(
      {
        candidatada: "Candidatura anotada. Boa sorte!",
        em_processo: "Anotado: em processo",
        encerrada: "Encerrada",
        descartada: "Tirada da lista",
        avaliar: "Voltou pra lista",
      }[k],
      () => vpatch(id, was),
    );
}
function cvPrompt(v) {
  return `Adapte o meu currículo para esta vaga.

VAGA
Empresa: ${v.empresa || "não informada"}
Cargo: ${v.cargo || ""}
Local: ${v.local || "não informado"}${v.modalidade ? ` (${v.modalidade})` : ""}
Link: ${v.link || "sem link"}
${v.tecnologias ? `Tecnologias: ${v.tecnologias}\n` : ""}${v.resumo ? `Resumo: ${v.resumo}\n` : ""}${v.lacunas ? `O que me falta: ${v.lacunas}\n` : ""}${v.descricao ? `\nDescrição que eu tenho:\n${v.descricao}\n` : ""}
REGRAS
1. Use só experiências, números e tecnologias que já estão no meu currículo. Não invente nem exagere nada.
2. Se a vaga pede algo que eu não tenho, não coloque no currículo. Liste no final, em "O que falta".
3. Escreva no idioma da vaga. Se não der pra saber, pergunte.
4. Traga primeiro o que mais combina com a vaga e use as palavras dela quando forem verdade pra mim.
5. No fim, mostre "O que mudei", em até 5 linhas.
${(v.descricao || "").length > 600 ? "" : "6. A descrição completa não está aqui. Se não conseguir abrir o link, me peça pra colar.\n"}`;
}

/* ================= levar pro GPT ================= */
function gptPrompt(o) {
  const e = get("config", "estilo") || {},
    tipo = isEsp(o) ? `espontânea${o.subtipo ? ` (${o.subtipo})` : ""}` : o.categoria,
    rules = [...(e.vocabulario || []), ...(e.estrutura || []), ...(e.honestidade || [])];
  const secs = ["=== LINKEDIN ===", "=== PRIMEIRO COMENTÁRIO ==="];
  if (o.categoria === "artigo") secs.push("=== MEDIUM TÍTULO ===", "=== MEDIUM ===", "=== DEV.TO TÍTULO ===", "=== DEV.TO ===");
  return `Escreva este post do meu jeito, como você já conhece.

TIPO: ${tipo}${o.dia_sugerido ? `\nDIA: ${br(o.dia_sugerido)}` : ""}
TEMA: ${o.titulo || "a definir"}

${o.linkedin?.trim() ? `PAUTA OU RASCUNHO (use os fatos, pode mudar o texto):\n${o.linkedin.trim()}\n` : ""}${o.validacao ? `\nONDE FOI CONFERIDO:\n${o.validacao}\n` : ""}${o.primeiro_comentario ? `\nLINKS DO PRIMEIRO COMENTÁRIO:\n${o.primeiro_comentario}\n` : ""}${o.medium?.trim() ? `\nARTIGO EM PORTUGUÊS (rascunho):\n${o.medium.trim()}\n` : ""}${o.devto?.trim() ? `\nARTIGO EM INGLÊS (rascunho):\n${o.devto.trim()}\n` : ""}
O QUE EU QUERO
${isEsp(o) ? "- De 1 a 4 frases, uma ideia só. Dica técnica pode ser um pouco maior." : o.categoria === "artigo" ? "- No LinkedIn, um texto curto que convide pro artigo. Medium em português e dev.to em inglês, completos." : "- Texto de LinkedIn até 2.500 caracteres, com palavras-chave em negrito Unicode."}
- Não invente vivência, número, fonte nem citação. O que só eu sei, deixe como [conta aqui: ...].
${rules.map((r) => "- " + r).join("\n")}

RESPONDA SÓ NESTE FORMATO, sem comentários seus:
${secs.map((s) => s + "\n...").join("\n")}`;
}
const GK = [
  [/^linkedin$/, "linkedin"],
  [/^primeiro comentario$/, "primeiro_comentario"],
  [/^medium titulo$/, "medium_titulo"],
  [/^medium$/, "medium"],
  [/^dev\.?to titulo$/, "devto_titulo"],
  [/^dev\.?to tags$/, "devto_tags"],
  [/^dev\.?to$/, "devto"],
];
function gptParse(t, cur) {
  const s = String(t)
      .replace(/\r/g, "")
      .trim()
      .replace(/^```\w*\n([\s\S]*)\n```$/, "$1"),
    re = /^[*#\s]*={2,}\s*(.+?)\s*={2,}[*\s]*$/gm,
    hits = [...s.matchAll(re)]
      .map((m) => ({ i: m.index, e: m.index + m[0].length, k: GK.find(([r]) => r.test(norm(m[1]).trim()))?.[1] }))
      .filter((h) => h.k);
  if (!hits.length) return s ? { [cur]: s } : {};
  const out = {};
  hits.forEach((h, n) => {
    const v = s.slice(h.e, hits[n + 1]?.i ?? s.length).trim();
    if (v && !/^(\.{3}|…|\(?(nenhum|vazio|n\/a|sem coment[aá]rio)\)?\.?)$/i.test(v)) out[h.k] = v;
  });
  return out;
}

/* ================= segunda agenda ================= */
const AG2 = CONFIG.agenda2;
let C2 = { week: "", events: [] },
  c2Off = null;
const in2 = (a, b) => ({
  calendarId: AG2,
  startTime: a + "T00:00:00",
  endTime: b + "T00:00:00",
  timeZone: TZ,
  orderBy: "startTime",
  pageSize: 250,
});
function localize(r) {
  let p = r?.payload;
  if (typeof p === "string")
    try {
      p = JSON.parse(p);
    } catch {}
  if (!p || typeof p !== "object") return r;
  const fx = (x) => {
    if (!x?.dateTime) return x;
    const d = new Date(x.dateTime);
    if (isNaN(d)) return x;
    const f = new Intl.DateTimeFormat("sv-SE", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(d);
    return { ...x, dateTime: f.replace(" ", "T") };
  };
  return { payload: { events: (p.events || p.items || []).map((e) => ({ ...e, start: fx(e.start), end: fx(e.end) })) } };
}
function parse2(r) {
  return parseEvents(localize(r)).map((e) => ({ ...e, outra: true }));
}
function watch2(week) {
  if (!mcp) {
    return;
  }
  if (C2.week === week && c2Off) return;
  c2Off?.();
  c2Off = null;
  C2 = { week, events: [] };
  const on = (ev) => {
    if (C2.week !== week) return;
    if (ev.type === "data") {
      try {
        C2 = { week, events: parse2(ev.result) };
      } catch {}
      later();
    }
  };
  if (mcp.watchTool)
    c2Off = mcp.watchTool("Google Calendar", "list_events", in2(week, addDays(week, 8)), on, { refetchInterval: 300000 });
  else {
    c2Off = () => {};
    mcp
      .callTool("Google Calendar", "list_events", in2(week, addDays(week, 8)))
      .then((result) => on({ type: "data", result }))
      .catch(() => {});
  }
}
const allEvents = () =>
  usaCopia()
    ? copiaAgenda().events
    : [
        ...CAL.events,
        ...(C2.week === CAL.week
          ? C2.events.filter(
              (e) => !CAL.events.some((x) => x.date === e.date && x.start === e.start && core(x.title) === core(e.title)),
            )
          : []),
      ];
function other(id) {
  const e = C2.events.find((x) => x.id === id);
  if (!e) return;
  const hit = onDay(e.date).filter((x) => x.id !== e.id && !x.all && !e.all && x.start < e.end && e.start < x.end);
  open(
    `<h2>${esc(e.title)}</h2><p>${dayTitle(e.date)}${e.start ? `, ${e.start} às ${e.end}` : ""}</p><p class="small muted">Está na agenda ${AG2}. Aqui é só pra ver: pra mudar, abra no Google.</p>${hit.length ? `<div class="note">Bate com ${hit.map((x) => esc(x.title.replace(/^\s*\[[^\]]*\]\s*/, "")) + " (" + x.start + ")").join(", ")}.</div>` : ""}<div class="acts">${link(e.link, "Abrir no Google").replace("<a ", '<a class="btnlink" ')}<button data-x>Fechar</button></div>`,
  );
}

/* ================= Muricy ================= */
let IV = { busy: false, live: "", plan: null, known: new Map() };
const ivDoc = () => get("config", "muricy") || { msgs: [], plano: null };
const ivSave = (p) => {
  const { id: _, ...o } = ivDoc();
  return save("config", "muricy", { ...o, ...p });
};
const ACAO = { criar: "Criar", mudar: "Mudar", apagar: "Apagar" };
function ivPlan(p) {
  if (!p?.itens?.length) return "";
  const done = p.estado !== "aberto";
  return `<div class="ivplan"><b>${done ? { feito: "Mudanças gravadas", cancelado: "Mudanças canceladas", parcial: "Gravado em parte" }[p.estado] : "Posso gravar isso?"}</b><div class="rows">${p.itens.map((x) => `<div style="${colorStyle(x.cor)}"><i class="dot"></i><div class="t"><b>${esc(ACAO[x.acao])}: ${esc(x.titulo)}</b><div class="small muted">${x.data ? dayTitle(x.data) : ""}${x.inicio ? `, ${esc(x.inicio)} às ${esc(x.fim)}` : x.data ? ", dia todo" : ""}${x.antes ? `. Antes: ${esc(x.antes)}` : ""}</div>${x.aviso && !done ? `<div class="small avisoc">${esc(x.aviso)}</div>` : ""}${x.erro ? `<div class="small avisoc">${esc(x.erro)}</div>` : ""}</div></div>`).join("")}</div>${done ? "" : `<div class="acts"><button class="gold" data-a="ivok"${IV.busy ? " disabled" : ""}>Gravar na agenda</button><button data-a="ivno"${IV.busy ? " disabled" : ""}>Cancelar</button></div>`}</div>`;
}
function ivPanel() {
  const d = ivDoc(),
    m = (d.msgs || []).slice(-12);
  return `<section class="card muricy" aria-label="Conversa com a Muricy"><div class="head"><h2>Muricy</h2><span class="small muted">cuida da sua agenda</span><span class="sp"></span>${m.length ? '<button type="button" class="mini" data-a="ivlimpa">Limpar conversa</button>' : ""}</div>
 <div class="ivmsgs" id="ivmsgs" role="log">${m.length || IV.busy ? "" : `<div class="ivoi">${arte("duvida")}<p>Me conta como quer a semana, do seu jeito. Eu mostro o que vai mudar e só gravo quando você deixar.</p></div>`}${m.map((x) => `<div class="ivm ${x.q === "eu" ? "eu" : ""}">${esc(x.t)}</div>`).join("")}${IV.busy ? `<div class="ivm" id="ivlive">${esc(IV.live || "Olhando sua agenda…")}</div>` : ""}${ivPlan(d.plano)}${IV.fail && !IV.busy ? `<div class="note"><b>Plano B:</b> o ChatGPT monta a proposta e o Divino confere do mesmo jeito.<div class="acts"><button class="gold" data-a="ivgpt">Levar pro ChatGPT</button><button data-a="ivre">Tentar com a Muricy de novo</button></div></div>` : ""}</div>
 ${ai && mcp ? `<form id="ivf"><textarea id="ivt" rows="2" aria-label="Mensagem pra Muricy" placeholder="{{exemploPedido}}"${IV.busy ? " disabled" : ""}></textarea><button class="gold"${IV.busy ? " disabled" : ""}>Enviar</button></form>` : '<div class="note">A Muricy só responde abrindo o Divino logada no Claude, com o Google Agenda conectado.</div>'}</section>`;
}
async function evBetween(a, b) {
  const [x, y] = await Promise.all([
    mcp.callTool(
      "Google Calendar",
      "list_events",
      { startTime: a + "T00:00:00", endTime: addDays(b, 1) + "T00:00:00", timeZone: TZ, orderBy: "startTime", pageSize: 250 },
      { cache: { refresh: true } },
    ),
    mcp.callTool("Google Calendar", "list_events", in2(a, addDays(b, 1)), { cache: { refresh: true } }).catch(() => null),
  ]);
  const l = [...parseEvents(x), ...(y ? parse2(y) : [])];
  l.forEach((e) => IV.known.set(e.id, e));
  l.sem2 = !y;
  return l;
}
const IVTOOLS = () => [
  {
    ...FERRAMENTAS[0],
    execute: async ({ de, ate }) => {
      if (!ehData(de) || !ehData(ate) || ate < de) throw new Error("Datas inválidas. Use AAAA-MM-DD.");
      if (ate > addDays(de, 31)) throw new Error("Peça no máximo 31 dias por vez.");
      const l = await evBetween(de, ate);
      return {
        compromissos: l.map((e) => ({
          id: e.id,
          dia: e.date,
          inicio: e.start || "dia todo",
          fim: e.end,
          titulo: e.title,
          cor: e.color || "padrão",
          agenda: e.outra ? "{{agenda2Rotulo}} (só leitura)" : "oficial",
        })),
        ...(l.sem2 ? { aviso: "Não consegui ler a agenda {{agenda2Rotulo}} agora. Avise." } : {}),
      };
    },
  },
  {
    ...FERRAMENTAS[1],
    execute: async ({ itens }) => {
      const out = validarItens(itens, { conhecidos: IV.known, hoje: today(), cores: GCOL, soLeitura: "{{agenda2Rotulo}}" }),
        { de, ate } = periodo(out),
        av = marcarChoques(out, await evBetween(de, ate));
      IV.plan = { itens: out, estado: "aberto" };
      return {
        ok: true,
        mostrado: out.length,
        conflitos: av,
        lembrete:
          "Ainda não foi gravado. Ela precisa tocar em Gravar na agenda. Se houver conflito, diga qual e sugira uma saída.",
      };
    },
  },
];
function ivPrompt(mensagem) {
  const historico = (ivDoc().msgs || [])
      .slice(-14, -1)
      .map((m) => (m.q === "eu" ? "Ela: " : "Você: ") + m.t)
      .join("\n"),
    p = ivDoc().plano;
  return promptMuricy({
    hoje: today(),
    hora: new Date().toTimeString().slice(0, 5),
    dono: "{{donoCompleto}}",
    soLeitura: "{{agenda2Rotulo}}",
    jeito: CONFIG.jeito,
    mensagem,
    historico,
    propostaAberta: p?.estado === "aberto" ? p.itens.map(({ velho, ...x }) => x) : undefined,
  });
}
const ivErr = (e) =>
  ({
    not_granted: "Preciso da sua autorização pra usar o Claude aqui.",
    rate_limited: "O Claude está no limite agora. Tenta de novo daqui a pouco.",
  })[e?.code] || "Não consegui responder agora. Sua mensagem ficou guardada, tenta de novo.";
async function ivSend(txt) {
  txt = txt.trim();
  if (!txt || IV.busy || !ai || !mcp) return;
  const cut = (l) => l.slice(-40);
  IV.busy = true;
  IV.live = "";
  IV.plan = null;
  await ivSave({ msgs: cut([...(ivDoc().msgs || []), { q: "eu", t: txt.slice(0, 6000), h: new Date().toISOString() }]) });
  render();
  ivDown();
  let rep = "";
  try {
    const { r, via } = await ivPergunta(txt, ({ text }) => {
      IV.live = text;
      const l = $("#ivlive");
      if (l) {
        l.textContent = text || "Pensando…";
        ivDown();
      }
    });
    IV.fail = "";
    if (via) logRun("muricy", "Muricy", "parcial", "Usou o plano B: respondeu com " + via);
    rep = String(r.text || "").trim() || (IV.plan ? "Montei. Dá uma olhada:" : "Não entendi, me explica de outro jeito?");
  } catch (e) {
    rep = ivErr(e);
    if (e?.code !== "not_granted") IV.fail = txt;
    logRun("muricy", "Muricy", "erro", "Não conseguiu responder: " + (e?.code || "erro desconhecido"));
  }
  const p = { msgs: cut([...(ivDoc().msgs || []), { q: "muricy", t: rep, h: new Date().toISOString() }]) };
  if (IV.plan) p.plano = IV.plan;
  IV.busy = false;
  IV.live = "";
  await ivSave(p);
  render();
  ivDown();
  $("#ivt")?.focus({ preventScroll: true });
}
const ivDown = () => {
  const b = $("#ivmsgs");
  if (b) b.scrollTop = b.scrollHeight;
};
async function ivApply() {
  const p = ivDoc().plano;
  if (IV.busy || p?.estado !== "aberto" || !mcp) return;
  IV.busy = true;
  const it = p.itens.map((x) => ({ ...x }));
  let ok = 0,
    bad = 0;
  for (const [i, x] of it.entries()) {
    IV.live = `Gravando ${i + 1} de ${it.length}…`;
    render();
    ivDown();
    const when = x.inicio
      ? { startTime: x.data + "T" + x.inicio + ":00", endTime: x.data + "T" + x.fim + ":00" }
      : { startTime: x.data + "T00:00:00", endTime: addDays(x.data, 1) + "T00:00:00", allDay: true };
    try {
      if (x.feito) continue;
      if (x.acao === "criar")
        await mcp.callTool("Google Calendar", "create_event", {
          summary: x.titulo,
          ...when,
          timeZone: TZ,
          ...(x.cor ? { colorId: x.cor } : {}),
          ...(x.descricao ? { description: x.descricao } : {}),
          ...(x.local ? { location: x.local } : {}),
        });
      else if (x.acao === "apagar")
        await mcp.callTool("Google Calendar", "delete_event", { eventId: x.id, notificationLevel: "NONE" });
      else {
        const v = x.velho || {},
          a = { eventId: x.id, notificationLevel: "NONE" };
        if (x.titulo !== v.title) a.summary = x.titulo;
        if (x.cor && x.cor !== v.color) a.colorId = x.cor;
        if (x.descricao) a.description = x.descricao;
        if (x.local) a.location = x.local;
        if (x.data !== v.date || x.inicio !== v.start || x.fim !== v.end) Object.assign(a, when, { timeZone: TZ });
        await mcp.callTool("Google Calendar", "update_event", a);
      }
      x.feito = true;
      delete x.erro;
      ok++;
    } catch (e) {
      bad++;
      x.erro = calErr(e);
      if (DENIED.includes(e.code)) {
        it.slice(i + 1).forEach((y) => (y.erro = "Não cheguei a tentar."));
        bad += it.length - i - 1;
        break;
      }
    }
    await pause(300);
  }
  IV.busy = false;
  IV.live = "";
  await ivSave({
    plano: { itens: it, estado: bad ? "parcial" : "feito" },
    msgs: [
      ...(ivDoc().msgs || []),
      {
        q: "muricy",
        t: bad
          ? `Gravei ${ok} e ${bad} não entrou. Confira na agenda antes de pedir de novo.`
          : `Pronto, gravei ${ok === 1 ? "1 mudança" : ok + " mudanças"} na sua agenda.`,
        h: new Date().toISOString(),
      },
    ].slice(-40),
  });
  logRun(
    "muricy",
    "Muricy",
    bad ? "parcial" : "ok",
    `Você confirmou e ela gravou ${ok} ${ok === 1 ? "mudança" : "mudanças"} na agenda${bad ? `; ${bad} não ${bad === 1 ? "entrou" : "entraram"}` : ""}`,
    {
      gravadas: it.filter((x) => x.feito).map((x) => `${ACAO[x.acao]}: ${x.titulo}, ${br(x.data).slice(0, 5)} ${x.inicio}`),
      nao_entraram: it.filter((x) => !x.feito).map((x) => `${x.titulo}: ${x.erro || ""}`),
    },
  );
  if (ok && it.some((x) => x.acao === "criar" && x.feito)) await save("config", "agenda", { ultima: curWeek(), quando: today() });
  await afterWrite();
  ivDown();
}

/* ================= agentes ================= */
const CCR = "Claude Code Remote";
const AGT = [
  [
    CONFIG.agentes.agenda,
    "Muricy, agenda",
    "Vê o que mudou nas duas agendas e avisa de choques.",
    "Lê o Google Agenda. Grava só no Divino.",
    ["Agenda", "Muricy"],
  ],
  [
    CONFIG.agentes.vagas,
    "Nina, vagas",
    "Lê o e-mail do {{pauteiro}}, atualiza as candidaturas e deixa respostas prontas.",
    "Lê e marca e-mails. Não envia nada.",
    ["Vagas e respostas"],
  ],
  [
    CONFIG.agentes.pautas,
    "Max, pautas",
    "Traz as pautas da semana pro Radar.",
    "Lê o repositório de pautas. Grava só no Divino.",
    ["Pautas do {{pauteiro}}"],
  ],
  [
    CONFIG.agentes.domingo,
    "Lucinda e Cadinho, domingo",
    "A Lucinda busca voluntariado e o Cadinho lê as suas métricas.",
    "Pesquisa na web. Grava só no Divino.",
    ["Voluntariado", "Métricas", "Voluntariado tech"],
  ],
  [
    CONFIG.agentes.hackathons,
    "Suelen, hackathons",
    "Procura hackathons que aceitam o Brasil.",
    "Pesquisa na web. Grava só no Divino.",
    ["Hackathons e desafios"],
  ],
  [
    CONFIG.agentes.eventos,
    "Suelen, eventos tech",
    "Atualiza a planilha de eventos e copia pra cá.",
    "Grava na planilha e no Divino.",
    ["Eventos"],
  ],
  [CONFIG.agentes.comedia, "Débora, comédia", "Procura shows em {{cidades}}.", "Grava na planilha e no Divino.", ["Comédia"]],
  [
    CONFIG.agentes.faxina,
    "Nilo, faxina do Gmail",
    "Organiza a caixa de entrada.",
    "Arquiva e manda pra lixeira. Nunca apaga de vez.",
    ["Faxina do Gmail"],
  ],
  [
    CONFIG.agentes.projetos,
    "Jorginho, projetos",
    "Confere README, descrição e situação dos repositórios.",
    "Só lê o GitHub. Grava só no Divino.",
    ["Projetos do GitHub", "Saúde dos projetos"],
  ],
  [
    CONFIG.agentes.espontaneas,
    "Max, espontâneas",
    "Sugeria posts curtos. O {{pauteiro}} faz isso agora.",
    "Grava só no Divino.",
    ["Espontâneas"],
  ],
].map(([t, n, d, m, l]) => ({ t, n, d, m, l }));
let TR = { state: "off", list: {}, at: 0, err: null },
  trBusy = "";
function trParse(r) {
  const bl = [r?.payload, ...(r?.result?.content || r?.content || []).map((c) => c?.text)];
  for (let p of bl) {
    if (p && typeof p === "object" && Array.isArray(p.data)) return p;
    if (typeof p === "string") {
      try {
        const j = JSON.parse(p);
        if (Array.isArray(j?.data)) return j;
      } catch {
        const i = p.lastIndexOf("}");
        if (i > 0)
          try {
            const j = JSON.parse(p.slice(0, i + 1));
            if (Array.isArray(j?.data)) return j;
          } catch {}
      }
    }
  }
  throw { code: "upstream_error" };
}
async function trLoad() {
  if (!mcp || TR.state === "loading") return;
  TR = { ...TR, state: "loading" };
  render();
  try {
    let cur = "",
      list = {};
    for (let i = 0; i < 8; i++) {
      const p = trParse(
        await mcp.callTool(
          CCR,
          "list_triggers",
          { limit: 100, recurring: true, ...(cur ? { cursor: cur } : {}) },
          { cache: false },
        ),
      );
      p.data.forEach(
        (x) =>
          (list[x.id] = {
            enabled: x.enabled,
            next: x.next_run_at,
            last: x.last_fired_at,
            run: x.last_run || null,
            hold: x.suspension_reason || x.ended_reason || "",
            cron: x.cron_expression || "",
          }),
      );
      if (!p.has_more || !p.next_cursor) break;
      cur = p.next_cursor;
    }
    TR = { state: "ok", list, at: Date.now(), err: null };
    store("agentesOk", "1");
    await guardaTempos();
  } catch (e) {
    TR = { ...TR, state: "error", err: e };
  }
  render();
}
const hm = (s) => {
  if (!s) return "";
  const d = new Date(s),
    k = iso(d),
    t = today(),
    h = d.toTimeString().slice(0, 5);
  return (
    (k === t
      ? "hoje"
      : k === addDays(t, 1)
        ? "amanhã"
        : k === addDays(t, -1)
          ? "ontem"
          : SEMANA[d.getDay()] + " " + br(k).slice(0, 5)) +
    ", " +
    h
  );
};
const NOMES = {
  "Vagas e respostas": "Nina",
  Comédia: "Débora",
  "Faxina do Gmail": "Nilo",
  Agenda: "Muricy",
  Muricy: "Muricy",
  Voluntariado: "Lucinda",
  "Voluntariado tech": "Lucinda",
  Métricas: "Cadinho",
  Eventos: "Suelen",
  "Hackathons e desafios": "Suelen",
  "Pautas do {{pauteiro}}": "Max",
  Espontâneas: "Max",
  "Projetos do GitHub": "Jorginho",
  "Saúde dos projetos": "Jorginho",
  "Tópicos da semana": "Nina",
  topicos: "Nina",
  "Ideias não técnicas": "Débora",
  ideias: "Débora",
  "Conversor em posts": "Max",
  conversor: "Max",
  eventos: "Suelen",
  metricas: "Cadinho",
  projetos: "Jorginho",
  voluntariado: "Lucinda",
};
const quem = (n) => NOMES[n] || n;
const TIMES = [
  ["📅 Organização", ["Muricy", "Suelen", "Lucinda", "Nilo"]],
  ["📊 Conteúdo", ["Max"]],
  ["🔎 Investigação", ["Nina", "Débora", "Jorginho"]],
];
const timeDe = (a) => (TIMES.find(([, l]) => l.some((n) => n && a.n.startsWith(n))) || TIMES.at(-1))[0];
const logsOf = (a) =>
  D.execucoes
    .filter((x) => a.l.includes(x.agente))
    .sort((x, y) => String(y.quando).localeCompare(String(x.quando)) || String(y.id).localeCompare(String(x.id)));
const FR = (s) => {
  const k = String(s || "")
    .replace(/^ROUTINE_RUN_FAILURE_REASON_/, "")
    .toLowerCase()
    .replace(/_/g, " ");
  return !k || k === "unspecified"
    ? "O Claude não informou o motivo."
    : "Motivo informado pelo Claude: " +
        ({
          "usage limit": "limite de uso atingido",
          "rate limited": "limite de uso atingido",
          timeout: "passou do tempo",
          "timed out": "passou do tempo",
        }[k] || k) +
        ".";
};
function agState(a) {
  const t = TR.list[a.t],
    lg = logsOf(a)[0];
  if (TR.state !== "ok" && !t)
    return lg
      ? {
          c: lg.status === "erro" ? "bad" : "",
          l: lg.status === "erro" ? "falhou" : "sem status ao vivo",
          bad: lg.status === "erro",
          why: lg.status === "erro" ? lg.resumo : "",
        }
      : { c: "", l: "sem status ao vivo" };
  if (!t) return { c: "warn", l: "não encontrado" };
  if (!t.enabled) return { c: "", l: "desligado", off: true };
  if (t.hold) return { c: "warn", l: "suspenso", bad: true, why: "O Claude suspendeu: " + t.hold.replace(/_/g, " ") + "." };
  const s = String(t.run?.status || "").replace("ROUTINE_RUN_STATUS_", "");
  if (/RUNNING|PENDING|QUEUED|STARTED/.test(s)) return { c: "blue", l: "rodando agora" };
  if (s && !/SUCCEEDED|UNSPECIFIED/.test(s)) return { c: "bad", l: "falhou", bad: true, why: FR(t.run.failure_reason) };
  if (t.next && Date.parse(t.next) < Date.now() - 54e5)
    return { c: "bad", l: "não rodou", bad: true, why: "Era pra ter rodado " + hm(t.next) + "." };
  if (lg?.status === "erro") return { c: "bad", l: "falhou", bad: true, why: lg.resumo };
  return { c: "good", l: "tudo certo" };
}
const RS = { ok: ["good", "deu certo"], parcial: ["warn", "com ressalvas"], erro: ["bad", "falhou"] };
const det = (d) =>
  d && typeof d === "object"
    ? Object.entries(d)
        .filter(([, v]) => (Array.isArray(v) ? v.length : v))
        .map(
          ([k, v]) =>
            `<div class="det"><b class="small">${esc(k[0].toUpperCase() + k.slice(1).replace(/_/g, " "))}${Array.isArray(v) ? ` (${v.length})` : ""}</b>${
              Array.isArray(v)
                ? `<ul>${v
                    .slice(0, 40)
                    .map((i) => `<li>${esc(typeof i === "string" ? i : Object.values(i).join(", "))}</li>`)
                    .join("")}</ul>`
                : `<p class="small">${esc(v)}</p>`
            }</div>`,
        )
        .join("")
    : "";
function agCard(a) {
  const s = agState(a),
    t = TR.list[a.t],
    lg = logsOf(a)[0],
    live = TR.state === "ok" && t;
  return `<article class="card item ag${s.off ? " off" : ""}"><div class="agh"><h3>${a.n}</h3><span class="tag ${s.c}">${s.l}</span></div><p class="small">${a.d}</p>${s.why ? `<div class="note small">${esc(s.why)}</div>` : ""}
 <dl class="small"><dt>Última vez</dt><dd>${live && (t.run?.fired_at || t.last) ? hm(t.run?.fired_at || t.last) : lg ? br(lg.quando).slice(0, 5) : "nunca, ou não registrou"}</dd>${live && t.enabled && t.next ? `<dt>Próxima</dt><dd>${hm(t.next)}</dd>` : ""}<dt>O que fez</dt><dd>${lg ? esc(String(lg.resumo || "").slice(0, 170)) + (String(lg.resumo || "").length > 170 ? "…" : "") : "Ainda não deixou registro aqui."}</dd><dt>Pode</dt><dd>${a.m}</dd></dl>
 <div class="acts"><button class="mini" data-a="aghist" data-id="${a.t}">Histórico</button>${live ? `<button class="mini" data-a="agrun" data-id="${a.t}"${trBusy || !t.enabled ? " disabled" : ""}>${s.bad ? "Tentar de novo" : "Rodar agora"}</button><button class="mini ${t.enabled ? "" : "gold"}" data-a="agon" data-id="${a.t}"${trBusy ? " disabled" : ""}>${t.enabled ? "Desligar" : "Ligar"}</button>` : ""}</div></article>`;
}
function agentesPage() {
  const c = get("config", "agentes") || {},
    bad = AGT.filter((a) => agState(a).bad);
  const st = !mcp
    ? '<div class="note">Pra ligar, desligar e ver falhas ao vivo, abra o Divino logada no Claude.</div>'
    : TR.state === "loading"
      ? '<div class="note" role="status">Conferindo os agentes…</div>'
      : TR.state === "error"
        ? `<div class="note">${{ server_not_connected: "O controle dos agentes não está conectado nesta conta.", not_in_manifest: "O controle dos agentes ainda não foi liberado pra este painel.", approval_required: "Falta sua autorização pra ver e controlar os agentes." }[TR.err?.code] || "Não consegui falar com os agentes agora."} O histórico abaixo continua valendo. <button class="mini" data-a="agload">Tentar de novo</button></div>`
        : TR.state === "off"
          ? '<div class="note">Toque pra ver o status ao vivo e poder ligar ou desligar. Na primeira vez, o Claude pede sua autorização. <button class="mini gold" data-a="agload">Ver ao vivo</button></div>'
          : bad.length
            ? `<div class="note"><b>${bad.length === 1 ? "1 agente precisa" : bad.length + " agentes precisam"} de atenção:</b> ${bad.map((a) => a.n).join(", ")}.</div>`
            : `<p class="muted small">Tudo rodando. Conferido às ${new Date(TR.at).toTimeString().slice(0, 5)}.</p>`;
  return (
    head("Agentes", TR.state === "ok" ? '<button data-a="agload">Atualizar</button>' : "") +
    st +
    saudeCard() +
    custosCard() +
    `<h2 class="vh">Sua equipe</h2>${TIMES.map(([t]) => {
      const l = AGT.filter((a) => timeDe(a) === t).sort(
        (a, b) => !!agState(b).bad - !!agState(a).bad || !!agState(a).off - !!agState(b).off,
      );
      return l.length ? `<h3 class="time">${t}</h3><div class="grid">${l.map(agCard).join("")}</div>` : "";
    }).join("")}` +
    logCard() +
    `
 <details class="card" style="margin-top:14px"><summary><b>Preferências que os agentes leem</b></summary><form id="cfg"><div class="form" style="margin-top:10px">${CFG.map(([k, l, d]) => `<label class="wide">${l}<textarea name="${k}" rows="${k === "fontes" ? 8 : 3}">${esc(cfgDraft[k] ?? c[k] ?? d)}</textarea></label>`).join("")}</div><div class="acts" style="margin-top:10px"><button class="primary">Salvar preferências</button></div></form></details>`
  );
}
function agHist(id) {
  const a = AGT.find((x) => x.t === id),
    t = TR.list[id],
    l = logsOf(a).slice(0, 15);
  open(
    `<h2>${a.n}</h2><p class="small muted">${a.d} ${a.m}</p>${t?.run ? `<p class="small"><b>Última execução no Claude:</b> ${hm(t.run.fired_at)}${t.run.finished_at ? `, durou ${Math.max(1, Math.round((Date.parse(t.run.finished_at) - Date.parse(t.run.fired_at)) / 6e4))} min` : ""}. ${/SUCCEEDED/.test(t.run.status) ? "Terminou bem." : FR(t.run.failure_reason)}</p>` : ""}<div class="rows">${l.map((x) => `<div><span class="tag ${(RS[x.status] || ["warn"])[0]}">${(RS[x.status] || [0, esc(x.status)])[1]}</span><div class="t"><b>${br(x.quando)}</b><div class="small">${esc(x.resumo)}</div>${det(x.detalhes)}</div></div>`).join("") || empty("Esse agente ainda não deixou registro no Divino.")}</div>`,
  );
}
async function agDo(id, run) {
  const a = AGT.find((x) => x.t === id),
    t = TR.list[id];
  if (!a || !t || trBusy) return;
  if (
    run &&
    a.l.includes("Faxina do Gmail") &&
    !(await ask("Rodar a faxina agora? Ela arquiva e-mails e manda promoções pra lixeira do Gmail.", "Rodar"))
  )
    return;
  trBusy = id;
  render();
  try {
    if (run) await mcp.callTool(CCR, "fire_trigger", { trigger_id: id }, { cache: false });
    else await mcp.callTool(CCR, "update_trigger", { trigger_id: id, enabled: !t.enabled }, { cache: false });
    logRun("voce", "Você", "ok", run ? `Mandou rodar: ${a.n}` : `${t.enabled ? "Desligou" : "Ligou"}: ${a.n}`);
    trBusy = "";
    toast(
      run
        ? `${a.n}: começou a rodar. O resultado aparece aqui em alguns minutos.`
        : `${a.n}: ${t.enabled ? "desligado" : "ligado"}`,
      run ? undefined : () => agDo(id),
    );
    await trLoad();
  } catch (e) {
    trBusy = "";
    render();
    toast(
      "Não deu certo. " +
        (e?.code === "approval_required" ? "Falta sua autorização." : "Confira o status antes de tentar de novo."),
    );
  }
}

/* ================= comédia ================= */
function comediaPage() {
  const all = D.shows
      .filter(match)
      .filter(
        (x) =>
          x.data >= today() &&
          (!F.shart || x.artista === F.shart) &&
          (!F.shcid || x.cidade === F.shcid) &&
          (!F.shmes || MESES[+x.data.slice(5, 7) - 1] === F.shmes),
      )
      .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)),
    l = all.filter((x) => (F.showdesc ? x.meu_status === "não quero" : x.meu_status !== "não quero")),
    gone = all.length - all.filter((x) => x.meu_status !== "não quero").length;
  return (
    head(
      "Comédia",
      `${gone || F.showdesc ? `<button data-a="showdesc">${F.showdesc ? "Voltar" : `Ver os que não quero (${gone})`}</button>` : ""}`,
    ) +
    `<p class="muted small">Shows em {{cidades}} dos comediantes que você acompanha. O radar procura a cada 4 dias.</p>` +
    filtros(
      sel("shart", "Artista", uniq(D.shows, "artista")) +
        sel("shcid", "Cidade", uniq(D.shows, "cidade")) +
        sel("shmes", "Mês", [
          ...new Set(
            D.shows
              .map((x) => x.data)
              .filter((d) => d >= today())
              .sort()
              .map((d) => MESES[+d.slice(5, 7) - 1]),
          ),
        ]) +
        limpa("shart", "shcid", "shmes"),
    ) +
    (l.length
      ? `<div class="grid">${l.map((x) => `<article class="card item"><div><span class="tag gold">${dayTitle(x.data)}${x.hora ? ", " + esc(x.hora) : ""}</span><span class="tag">${esc(x.cidade)}</span>${x.agenda_id ? '<span class="tag good">na agenda</span>' : ""}</div><h3>${esc(x.artista)}</h3><div class="small muted">${esc(x.local)}</div>${x.obs ? `<p class="small">${esc(x.obs)}</p>` : ""}<div class="acts">${link(x.link, "Ingressos").replace("<a ", '<a class="btnlink" ')}${F.showdesc ? `<button class="mini" data-a="showst" data-k="" data-id="${esc(x.id)}">Quero de novo</button>` : `${x.agenda_id ? "" : `<button class="mini gold" data-a="showag" data-id="${esc(x.id)}">Pôr na agenda</button>`}<button class="mini" data-a="showst" data-k="não quero" data-id="${esc(x.id)}">Não quero</button>`}</div></article>`).join("")}</div>`
      : empty("Nenhum show marcado por enquanto. O radar procura a cada poucos dias."))
  );
}
async function showAg(id) {
  const x = get("shows", id);
  if (!x) return;
  if (!mcp) return toast("Agenda indisponível nesta visualização.");
  if (
    !(await ask(`Pôr na agenda: ${x.artista}, ${dayTitle(x.data)}${x.hora ? " às " + x.hora : ", dia todo"}?`, "Pôr na agenda"))
  )
    return;
  const fim = x.hora
    ? (() => {
        const m = Math.min(+x.hora.slice(0, 2) * 60 + +x.hora.slice(3) + 120, 1439);
        return String((m / 60) | 0).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
      })()
    : "";
  try {
    const r = await mcp.callTool("Google Calendar", "create_event", {
      ...eventArgs({ summary: `[PESSOAL] 🎤 ${x.artista}`, date: x.data, inicio: x.hora, fim, ramo: "PESSOAL", local: x.local }),
      ...(x.link ? { description: "Ingressos: " + x.link } : {}),
    });
    await patch("shows", id, { agenda_id: evId(r) || "sim", meu_status: "vou" });
    toast("Na agenda. Falta comprar o ingresso!");
  } catch (e) {
    toast(calErr(e));
  }
}

/* ================= saúde dos projetos ================= */
const CAPA = CONFIG.capas;
const VER = { "virar case": ["Virar case", "good"], manter: ["Manter como está", "blue"], arquivar: ["Arquivar", ""] };
function projetosPage() {
  const a = D.projetos.filter(match).filter((x) => x.repo && x.status !== "descartado"),
    h = a.filter(
      (x) =>
        VER[x.veredito] &&
        (!F.pver || VER[x.veredito][0] === F.pver) &&
        (!F.prd || (x.readme === "ok" ? "em dia" : x.readme) === F.prd) &&
        (!F.ppen || ((x.falta || []).length ? "Com pendência" : "Sem pendência") === F.ppen),
    ),
    old = live(D.projetos).filter((x) => x.angulo);
  return (
    head("Projetos", `<button data-a="add" data-c="projetos">+ Projeto</button>`) +
    `<p class="muted small">O veredito é uma sugestão do agente. Você decide em “Editar”. Ele confere todo sábado.</p>` +
    filtros(
      sel(
        "pver",
        "Veredito",
        Object.values(VER).map((v) => v[0]),
      ) +
        sel("prd", "README", ["em dia", "desatualizado", "incompleto", "sem README"]) +
        sel("ppen", "Pendências", ["Com pendência", "Sem pendência"]) +
        limpa("pver", "prd", "ppen"),
    ) +
    (h.length ? "" : empty("Nenhum projeto com esses filtros.")) +
    Object.entries(VER)
      .map(([k, [n, c]]) => {
        const l = h
          .filter((x) => x.veredito === k)
          .sort((x, y) => String(y.ultimo_commit).localeCompare(String(x.ultimo_commit)));
        return l.length
          ? `<h2 class="vh">${n} <span class="muted">${l.length}</span></h2><div class="grid">${l.map((x) => `<article class="card item${CAPA[x.repo] ? " livro" : ""}">${CAPA[x.repo] ? arte(CAPA[x.repo], "capa", "Capa do livro " + esc(x.repo)) : ""}<div>${x.readme === "ok" ? '<span class="tag good">README em dia</span>' : x.readme ? `<span class="tag warn">README ${esc(x.readme)}</span>` : ""}<span class="tag ${x.descricao === "não" ? "warn" : x.descricao === "sim" ? "good" : ""}">${x.descricao === "sim" ? "com descrição" : x.descricao === "não" ? "sem descrição" : "descrição não conferida"}</span></div><h3>${link(x.url, x.repo) || esc(x.repo)}</h3><p class="small">${esc(x.motivo)}</p>${(x.falta || []).length ? `<div class="small"><b>O que falta</b><ul class="falta">${(Array.isArray(x.falta) ? x.falta : [x.falta]).map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>` : ""}<div class="small muted">Última mudança em ${br(x.ultimo_commit)}</div><div class="acts">${act("edit", "projetos", x.id, "Editar")}</div></article>`).join("")}</div>`
          : "";
      })
      .join("") +
    (old.length
      ? `<details class="card" style="margin-top:16px"><summary><b>Ideias de post dos projetos (${old.length})</b></summary><div style="margin-top:12px">${list("projetos", old, "")}</div></details>`
      : "")
  );
}

/* ================= apoio: filtros, registro, próximos 7 dias ================= */
const limpa = (...ks) =>
  ks.some((k) => F[k] != null && F[k] !== "") ? '<button class="mini" data-a="limpar">Limpar filtros</button>' : "";
const filtros = (h) => `<div class="filtros">${h}</div>`;
const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};
const hhmm = () => {
  const d = new Date();
  return p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds());
};
/* tudo que o painel faz sozinho ou por clique em agente/agenda deixa registro */
const logRun = (id, agente, status, resumo, detalhes) =>
  save("execucoes", `${id}-${today()}-${hhmm()}`, {
    agente,
    quando: today(),
    status,
    resumo: String(resumo).slice(0, 300),
    itens: 0,
    ...(detalhes ? { detalhes } : {}),
  });
const ERR = new Set();
function panelError(m) {
  m = String(m || "").slice(0, 200);
  if (!m || /ResizeObserver|Script error/i.test(m) || ERR.has(m) || ERR.size > 2 || !db || loaded.size < COLS.length) return;
  ERR.add(m);
  logRun("painel", "Painel", "erro", "Erro na tela " + (PAGES[tab]?.[0] || tab) + ": " + m);
}
addEventListener("error", (e) => panelError(e.message));
addEventListener("unhandledrejection", (e) => panelError(e.reason?.message || e.reason?.code));
let PX = { state: "off", at: 0, events: [] };
async function pxLoad(force) {
  if (!mcp || PX.state === "loading" || (!force && Date.now() - PX.at < 6e5)) return;
  PX = { ...PX, state: "loading", at: Date.now() };
  try {
    const l = await evBetween(today(), addDays(today(), 7));
    PX = {
      state: "ok",
      at: Date.now(),
      events: [...l].sort((a, b) => (a.date + (a.start || "")).localeCompare(b.date + (b.start || ""))),
      sem2: l.sem2,
    };
  } catch (e) {
    PX = { ...PX, state: "error", err: e };
  }
  later();
}
const limpo = (t) => String(t || "").replace(/^\s*\[[^\]]*\]\s*/, "");
/* agrupa por compromisso: cada um aparece uma vez, com tudo em que ele bate */
const choques = () => acharChoques(PX.events, { dia: today(), hora: new Date().toTimeString().slice(0, 5) });
const entrevista = (e) => e.outra || /entrevista|interview|recrutador|processo seletivo|\bprova\b/i.test(e.title);
function proMuricy(txt) {
  calWeek = "";
  location.hash = "agenda";
  setTimeout(() => {
    const t = $("#ivt");
    if (t) {
      t.value = txt;
      t.focus();
      t.scrollIntoView({ block: "center" });
    }
  }, 120);
}

/* ================= resumo da semana ================= */
const wkKey = () => monday();
function resumoPage() {
  pxLoad();
  const t = today(),
    de = addDays(t, -6),
    ate = addDays(t, 7),
    V = vagas(),
    n7 = (x) => x >= de && x <= t;
  const ent = PX.events.filter(entrevista),
    ch = choques();
  const pz = [
    ...V.filter(
      (v) => v.prazo && ["pendente", "em_processo"].includes(v.status) && v.prazo >= t && v.prazo <= addDays(t, 14),
    ).map((v) => [v.prazo, v.empresa || v.cargo, v.detalhe || v.cargo, "#vagas"]),
    ...D.eventos
      .filter((x) => ["quero ir", "inscrita"].includes(x.meu_status) && !evPast(x) && evDay(x) >= t && evDay(x) <= addDays(t, 14))
      .map((x) => [evDay(x), x.nome, isChal(x) ? "prazo do " + String(x.tipo).toLowerCase() : "evento", "#eventos"]),
    ...D.shows
      .filter((x) => x.agenda_id && x.data >= t && x.data <= addDays(t, 14))
      .map((x) => [x.data, x.artista, "show", "#comedia"]),
  ].sort((a, b) => a[0].localeCompare(b[0]));
  const vazios = emptyDays(),
    pub = D.rascunhos.filter((r) => r.status === "publicado" && n7(pubDate(r))),
    imp = D.metricas.filter((m) => n7(m.data)).reduce((a, m) => a + num(m.impressoes), 0);
  const nov = V.filter((v) => n7(v.analisada || "") && v.status === "avaliar"),
    cand = V.filter((v) => n7(v.candidatada_em || "")),
    ret = V.filter((v) => n7(v.resposta_em || ""));
  const runs = D.execucoes.filter((x) => n7(x.quando || "")),
    bad = AGT.filter((a) => agState(a).bad),
    feito = get("config", "resumo")?.ultima === wkKey();
  const sec = (h, b, a = "") =>
      `<section class="card"><div class="head"><h2>${h}</h2><span class="sp"></span>${a}</div>${b}</section>`,
    ver = (h, l = "Abrir") => `<a class="small" href="${h}">${l}</a>`;
  const pxs = !mcp
    ? '<p class="muted">Abra o Divino logada no Claude pra ver a agenda aqui.</p>'
    : PX.state === "loading" && !PX.events.length
      ? '<p class="muted" role="status">Lendo suas duas agendas…</p>'
      : PX.state === "error"
        ? `<p class="muted">Não consegui ler a agenda agora. <button class="mini" data-a="pxre">Tentar de novo</button></p>`
        : "";
  return (
    head(
      "Resumo da semana",
      `<button class="${feito ? "" : "gold"}" data-a="fechar"${feito ? " disabled" : ""}>${feito ? "Semana revisada ✓" : "Marcar como revisada"}</button>`,
    ) +
    `<div class="resumo">` +
    sec(
      "Entrevistas e compromissos importantes",
      pxs ||
        (ent.length
          ? `<div class="rows">${ent.map((e) => `<div><span class="tag gold">${br(e.date).slice(0, 5)}${e.start ? ", " + esc(e.start) : ""}</span><div class="t"><b>${esc(limpo(e.title))}</b><div class="small muted">${dayTitle(e.date)}${e.end ? `, até ${esc(e.end)}` : ""}${e.outra ? ", agenda {{agenda2Rotulo}}" : ""} ${link(e.link, "Abrir")}</div></div></div>`).join("")}</div>`
          : '<p class="muted">Nenhuma entrevista nem prova nos próximos 7 dias.</p>'),
      ver("#agenda", "Ver agenda"),
    ) +
    sec(
      "Horários que batem",
      pxs ||
        (ch.length
          ? `<div class="rows">${ch.map(([a, b]) => `<div><span class="tag warn">${br(a.date).slice(0, 5)}</span><div class="t"><b>${esc(limpo(a.title))}</b> <span class="small muted">${a.start} às ${a.end}</span><div>com <b>${esc(limpo(b.title))}</b> <span class="small muted">${b.start} às ${b.end}</span></div></div></div>`).join("")}</div><div class="acts" style="margin-top:10px"><button class="gold" data-a="choque">Pedir ajuda pra Muricy</button></div>`
          : '<p class="muted">Nenhum choque nos próximos 7 dias. 🎉</p>'),
    ) +
    sec(
      "Prazos em 14 dias",
      pz.length
        ? `<div class="rows">${pz.map(([d, a, b, h]) => `<div><span class="tag ${daysTo(d) <= 3 ? "warn" : ""}">${br(d).slice(0, 5)}</span><div class="t"><a href="${h}">${esc(a)}</a><div class="small muted">${esc(b)}</div></div></div>`).join("")}</div>`
        : '<p class="muted">Nenhum prazo chegando.</p>',
    ) +
    sec(
      "Vagas",
      `<div class="nums"><div><b>${nov.length}</b><span>novas pra olhar</span></div><div><b>${cand.length}</b><span>candidaturas em 7 dias</span></div><div><b>${ret.length}</b><span>retornos em 7 dias</span></div></div>`,
      ver("#vagas", "Ver vagas"),
    ) +
    sec(
      "Posts",
      `<div class="nums"><div><b>${pub.length}</b><span>no ar em 7 dias</span></div><div><b>${fmt(imp)}</b><span>impressões deles</span></div><div><b>${vazios.length}</b><span>dias sem post à frente</span></div></div>${vazios.length ? `<p class="small muted">Faltam: ${vazios.map((d) => WD[dow(d)] + " " + br(d).slice(0, 5)).join(", ")}.</p>` : ""}`,
      ver("#pauta", "Ver pauta"),
    ) +
    sec(
      "O que os agentes fizeram",
      `${bad.length ? `<div class="note"><b>Precisa de atenção:</b> ${bad.map((a) => a.n).join(", ")}.</div>` : ""}<div class="rows">${
        AGT.map((a) => [a, runs.filter((x) => a.l.includes(x.agente))])
          .filter(([, l]) => l.length)
          .map(
            ([a, l]) =>
              `<div><span class="tag ${l.some((x) => x.status === "erro") ? "bad" : l.some((x) => x.status === "parcial") ? "warn" : "good"}">${l.length}x</span><div class="t"><b>${a.n}</b><div class="small muted">${esc(String([...l].sort((x, y) => String(y.quando).localeCompare(String(x.quando)) || String(y.id).localeCompare(String(x.id)))[0].resumo || "").slice(0, 160))}</div></div></div>`,
          )
          .join("") || '<p class="muted">Nenhum registro nos últimos 7 dias.</p>'
      }</div>`,
      ver("#agentes", "Ver agentes"),
    ) +
    `</div>`
  );
}

/* ================= cópia de segurança automática =================
   Duas cópias alternadas (a e b) dentro do banco privado do painel. Protege contra apagar ou mudar algo sem querer.
   Se o próprio painel for apagado, só o arquivo baixado salva: por isso o botão "Baixar" continua. */
const BKDAYS = DIAS_ENTRE_COPIAS;
let bkBusy = false;
const bkDoc = () => get("config", "backup") || {};
async function autoBackup(force) {
  if (!db || bkBusy || loaded.size < COLS.length) return false;
  const m = bkDoc();
  if (!force && !precisaCopiar(m.quando, today())) return false;
  bkBusy = true;
  try {
    const slot = proximaVaga(m.slot),
      parts = fatiar(Object.fromEntries(COLS.map((c) => [c, D[c]])));
    for (let i = 0; i < parts.length; i++) {
      await db.doc(`backups/${slot}-${i}`).set(parts[i]);
      await pause(250);
    }
    const total = COLS.reduce((a, c) => a + D[c].length, 0),
      info = { quando: today(), partes: parts.length, itens: total },
      { id: _, ...old } = m;
    if (!(await save("config", "backup", { ...old, ...info, slot, [slot]: info }))) throw new Error("não gravou o índice");
    bkBusy = false;
    return true;
  } catch (e) {
    bkBusy = false;
    logRun("backup", "Painel", "erro", "A cópia de segurança falhou: " + (e.message || e.code));
    return false;
  }
}
async function readAuto(slot) {
  const i = bkDoc()[slot];
  if (!i) throw new Error("Cópia não encontrada.");
  const partes = [];
  for (let n = 0; n < i.partes; n++) {
    const s = await db.doc(`backups/${slot}-${n}`).get();
    partes.push(typeof s.data === "function" ? s.data() : s.data);
  }
  return juntar(partes);
}

/* ================= custos =================
   Agentes: só execuções e tempo (usoCard). As tarefas agendadas não têm acesso à contagem de tokens: testado em 30/12/2026.
   Se um dia execucoes.custo vier preenchido, o cartão com valores (custosCard) volta sozinho.
   Claude dentro do painel (Muricy e botões): ESTIMADO pelo tamanho do texto, porque o painel não recebe a contagem.
   US$ por milhão de tokens: [entrada, saída, leitura de cache, gravação de cache de 1h]. Conferido em 30/12/2026. */
const PRECO_EM = PRECOS_CONFERIDOS_EM,
  PRECO_URL = "https://platform.claude.com/docs/en/about-claude/pricing";
const usd = (c) => emDolar(c) ?? 0;
const toks = totalTokens;
const ehCusto = (c) => c && typeof c === "object" && toks(c) > 0;
const din = (v) => (v > 0 && v < 0.01 ? "menos de US$ 0,01" : "US$ " + v.toFixed(2).replace(".", ","));
const mil = (n) =>
  n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " mi" : n >= 1e3 ? Math.round(n / 1e3) + " mil" : String(Math.round(n));
const CPT = LETRAS_POR_TOKEN;
function medir(f) {
  if (!f) return f;
  const len = (x) => (typeof x === "string" ? x.length : JSON.stringify(x ?? "").length);
  const roda = async (fn, inp, o = {}) => {
    const base = Array.isArray(inp) ? inp.reduce((a, m) => a + len(m.content), 0) : len(inp);
    let acc = 0,
      tin = base,
      ok = false,
      out = 0;
    const opt = o.tools
      ? {
          ...o,
          tools: o.tools.map((t) => ({
            ...t,
            execute: async (a, c) => {
              let r;
              try {
                r = await t.execute(a, c);
                return r;
              } catch (e) {
                r = e.message;
                throw e;
              } finally {
                acc += len(a) + len(r);
                tin += base + acc;
              }
            },
          })),
        }
      : o;
    try {
      const r = await fn(inp, opt);
      ok = true;
      out = len(r?.text ?? r);
      return r;
    } catch (e) {
      if (e?.text) {
        ok = true;
        out = e.text.length;
      }
      throw e;
    } finally {
      if (ok) anota(tin / CPT, (out + acc) / CPT);
    }
  };
  const g = (i, o) => roda(f, i, o);
  g.json = (i, o) => roda(f.json, i, o);
  g.limits = (...a) => f.limits(...a);
  return g;
}
async function anota(i, o) {
  const c = get("config", "custos") || {},
    t = today(),
    d = { ...(c.painel || {}) },
    x = d[t] || { n: 0, input: 0, output: 0 };
  d[t] = { n: x.n + 1, input: Math.round(x.input + i), output: Math.round(x.output + o) };
  Object.keys(d)
    .sort()
    .slice(0, -90)
    .forEach((k) => delete d[k]);
  const { id: _, ...r } = c;
  await save("config", "custos", { ...r, painel: d });
}
function custos(dias) {
  const de = addDays(today(), 1 - dias),
    run = D.execucoes.filter((x) => x.quando >= de && x.quando <= today());
  const L = AGT.map((a) => {
    const l = run.filter((x) => a.l.includes(x.agente)),
      m = l.filter((x) => ehCusto(x.custo)),
      r = TR.list[a.t]?.run;
    return {
      a,
      n: l.length,
      med: m.length,
      tok: m.reduce((s, x) => s + toks(x.custo), 0),
      usd: m.reduce((s, x) => s + usd(x.custo), 0),
      min: r?.finished_at ? (Date.parse(r.finished_at) - Date.parse(r.fired_at)) / 6e4 : null,
    };
  });
  const p = Object.entries(get("config", "custos")?.painel || {})
      .filter(([d]) => d >= de && d <= today())
      .map(([, x]) => x),
    pt = {
      n: p.reduce((s, x) => s + num(x.n), 0),
      input: p.reduce((s, x) => s + num(x.input), 0),
      output: p.reduce((s, x) => s + num(x.output), 0),
      modelo: "claude-sonnet-5-5",
    };
  return {
    L,
    p: { n: pt.n, tok: pt.input + pt.output, usd: usd(pt) },
    total: L.reduce((s, x) => s + x.usd, 0) + usd(pt),
    med: L.reduce((s, x) => s + x.med, 0),
    runs: L.reduce((s, x) => s + x.n, 0),
  };
}
const limiteUsd = () => num(get("config", "custos")?.limite);
const segPeriodo = () =>
  `<div class="seg" role="group" aria-label="Período">${["Hoje", "7 dias", "30 dias"].map((p) => `<button type="button" data-a="cper" data-id="${p}" aria-pressed="${(F.cper || "7 dias") === p}">${p}</button>`).join("")}</div>`;
const minutos = (m) => (m < 1 ? "menos de 1 min" : `${Math.round(m)} min`);
/* As tarefas agendadas não recebem a contagem de tokens. Sem número medido, mostra só o que se sabe: execuções e tempo. */
const tempos = () => get("config", "tempos")?.rodadas || {};
async function guardaTempos() {
  if (!db || !loaded.has("config")) return;
  const novo = guardarTempos(tempos(), Object.fromEntries(Object.entries(TR.list).map(([id, t]) => [id, t.run])), today());
  if (novo) await save("config", "tempos", { rodadas: novo });
}
function usoCard(c, dias) {
  const de = addDays(today(), 1 - dias),
    L = AGT.map((a) => ({
      a,
      ...resumirTempo(
        D.execucoes.filter((x) => a.l.includes(x.agente)),
        tempos()[a.t],
        de,
        today(),
      ),
    }))
      .filter((x) => x.rodadas)
      .sort((x, y) => y.segundos - x.segundos || y.rodadas - x.rodadas),
    seg = L.reduce((n, x) => n + x.segundos, 0),
    rod = L.reduce((n, x) => n + x.rodadas, 0),
    mx = Math.max(...L.map((x) => x.segundos), 1),
    vez = (n) => `${n} ${n === 1 ? "execução" : "execuções"}`;
  const row = (n, sub, v, nota, qt, aviso = "") =>
    `<div class="cst"><div><b>${n}</b><div class="small muted">${sub}</div>${aviso}</div><div class="cbar" aria-hidden="true"><i style="width:${qt ? Math.max(2, (qt / mx) * 100) : 0}%"></i></div><div class="cval">${v ? `<b>${v}</b>` : ""}<div class="small muted">${nota}</div></div></div>`;
  return `<section class="card" style="margin-top:14px" id="custos"><div class="head"><h2>Uso dos agentes</h2><span class="sp"></span>${segPeriodo()}</div>
 <div class="nums"><div><b>${seg ? minutos(seg / 60) : "Medindo"}</b><span>${seg ? "de trabalho" : "o tempo entra quando você toca em “Ver ao vivo”"}</span></div><div><b>${rod}</b><span>execuções</span></div></div>
 <p class="small muted">Tempo entre o começo e o fim de cada execução, pelo relógio do Claude. Não é custo: as tarefas agendadas não informam quantos tokens gastaram.</p>
 <div class="csts">${L.map((x) =>
   row(
     x.a.n,
     `${vez(x.rodadas)}${x.medidas && x.medidas < x.rodadas ? `, ${x.medidas} com tempo` : ""}`,
     x.segundos ? minutos(x.segundos / 60) : "",
     x.segundos ? `média de ${minutos(x.segundos / x.medidas / 60)}` : "sem tempo ainda",
     x.segundos,
     x.foraDoNormal ? '<span class="tag warn">a última levou mais que o dobro</span>' : "",
   ),
 ).join(
   "",
 )}${row("Claude dentro do painel", `${c.p.n} ${c.p.n === 1 ? "pedido" : "pedidos"}: Muricy e botões de texto`, c.p.usd ? din(c.p.usd) : "", c.p.usd ? "estimado pelo tamanho do texto" : "", 0)}</div></section>`;
}
function custosCard() {
  const dias = F.cper === "Hoje" ? 1 : F.cper === "30 dias" ? 30 : 7,
    c = custos(dias),
    lim = limiteUsd(),
    mes = dias === 30 ? c.total : custos(30).total,
    mx = Math.max(...c.L.map((x) => x.usd), c.p.usd, 0.0001);
  if (!custos(30).med) return usoCard(c, dias);
  const row = (n, sub, x, est) =>
    `<div class="cst"><div><b>${n}</b><div class="small muted">${sub}</div></div><div class="cbar" aria-hidden="true"><i style="width:${x.usd ? Math.max(2, (x.usd / mx) * 100) : 0}%"></i></div><div class="cval">${x.usd ? `<b>${din(x.usd)}</b><div class="small muted">${mil(x.tok)} tokens${est ? ", estimado" : ""}</div>` : '<span class="small muted">sem medição ainda</span>'}</div></div>`;
  return `<section class="card" style="margin-top:14px" id="custos"><div class="head"><h2>Custos</h2><span class="sp"></span><div class="seg" role="group" aria-label="Período">${["Hoje", "7 dias", "30 dias"].map((p) => `<button type="button" data-a="cper" data-id="${p}" aria-pressed="${(F.cper || "7 dias") === p}">${p}</button>`).join("")}</div></div>
 <div class="nums"><div><b>${c.total ? din(c.total) : "Medindo"}</b><span>${c.total ? "equivalente na API" : "o valor aparece nas próximas execuções"}</span></div><div><b>${c.runs}</b><span>execuções</span></div><div><b>${c.runs ? Math.round((c.med / c.runs) * 100) : 0}%</b><span>delas com medição</span></div></div>
 <p class="small muted">É quanto custaria pela tabela pública da API. <b>Não é uma fatura:</b> os agentes rodam no seu plano do Claude. ${link(PRECO_URL, "Preços")} conferidos em ${PRECO_EM}.</p>
 ${lim && mes >= lim * 0.8 ? `<div class="note"><b>${mes >= lim ? "Passou do" : "Perto do"} limite:</b> ${din(mes)} de ${din(lim)} em 30 dias.</div>` : ""}
 <div class="csts">${[...c.L]
   .filter((x) => x.n || x.usd)
   .sort((a, b) => b.usd - a.usd || b.n - a.n)
   .map((x) =>
     row(
       x.a.n,
       `${x.n} ${x.n === 1 ? "execução" : "execuções"}${x.med && x.med < x.n ? `, ${x.med} com medição` : ""}${x.min != null ? `, a última levou ${x.min < 1 ? "menos de 1" : Math.round(x.min)} min` : ""}`,
       x,
     ),
   )
   .join(
     "",
   )}${row("Claude dentro do painel", `${c.p.n} ${c.p.n === 1 ? "pedido" : "pedidos"}: Muricy e botões de texto`, c.p, true)}</div>
 <form id="limf" class="filtros" style="margin:12px 0 0"><label class="small" for="lim">Me avisar em 80% de US$</label><input id="lim" type="number" min="0" step="0.5" inputmode="decimal" value="${lim || ""}" placeholder="sem limite"><button class="mini">Salvar limite</button><span class="small muted">por 30 dias</span></form></section>`;
}

/* ================= planos B ================= */
/* agenda: se o Google falhar, mostra a última cópia que o agente guardou, só pra leitura */
function copiaAgenda() {
  const s = get("config", "agenda_snapshot");
  if (!s || !Array.isArray(s.itens)) return null;
  return {
    em: s.lido_em,
    ate: s.ate,
    events: s.itens
      .filter((x) => /^\d{4}-\d{2}-\d{2}/.test(x.inicio || ""))
      .map((x) => ({
        id: String(x.id),
        title: String(x.titulo || "(sem título)"),
        all: x.inicio.length < 11,
        date: x.inicio.slice(0, 10),
        last: x.inicio.slice(0, 10),
        start: x.inicio.slice(11, 16),
        end: String(x.fim || "").slice(11, 16),
        color: "",
        location: "",
        link: "",
        copia: true,
        outra: x.agenda === "{{agenda2Rotulo}}",
      })),
  };
}
const usaCopia = () => CAL.state === "error" && !CAL.events.length && !!copiaAgenda();
/* Muricy: modelo padrão, depois o mais forte, depois o ChatGPT pelas mãos dela. Toda proposta passa pela mesma conferência. */
const ivPergunta = async (txt, onText) => {
  const { resposta: r, planoB } = await comPlanoB(
    (modelTier) => ai(ivPrompt(txt), { tools: IVTOOLS(), cache: false, onText, modelTier }),
    {
      podeRepetir: () => !IV.plan,
      aoTrocar: () => {
        IV.live = "O modelo de sempre falhou. Tentando com outro…";
        render();
      },
    },
  );
  return { r, via: planoB ? "outro modelo do Claude" : "" };
};
async function ivGpt() {
  const txt = IV.fail || [...(ivDoc().msgs || [])].reverse().find((m) => m.q === "eu")?.t || "";
  let l;
  try {
    l = await evBetween(today(), addDays(today(), 14));
  } catch {
    return toast("Sem ler a sua agenda eu não consigo montar isso com segurança. Tente de novo daqui a pouco.");
  }
  const p =
    ivPrompt(txt)
      .replace(/- Antes de responder sobre a agenda[^\n]*\n/, "")
      .replace(
        /- Pra qualquer mudança, use propor_mudancas[^\n]*\n/,
        "- Proponha as mudanças só no formato JSON pedido no fim. Ela confere antes de gravar.\n",
      ) +
    `\n\nCOMPROMISSOS DOS PRÓXIMOS 14 DIAS\n${l.map((e) => `${e.id} | ${e.date} | ${e.start || "dia todo"}${e.end ? "-" + e.end : ""} | ${e.title} | ${e.outra ? "{{agenda2Rotulo}}, só leitura" : "oficial"}`).join("\n")}\n\nRESPONDA SÓ COM ESTE JSON, sem mais nada:\n{"itens":[{"acao":"criar|mudar|apagar","id":"obrigatório em mudar e apagar","titulo":"","data":"AAAA-MM-DD","inicio":"HH:MM","fim":"HH:MM","cor":"número"}]}`;
  await copy(p);
  open(
    `<h2>Plano B: ChatGPT</h2><p>A instrução já está copiada, com os seus compromissos dos próximos 14 dias. Cole no ChatGPT, copie a resposta e cole aqui.</p><textarea id="ivg" rows="7" aria-label="Resposta do ChatGPT" placeholder='{"itens":[…]}'></textarea><div id="ivge" aria-live="polite"></div><div class="acts"><button class="gold" id="ivgo">Conferir</button><a class="btnlink" href="https://chatgpt.com/" target="_blank" rel="noopener">Abrir o ChatGPT</a><button data-x>Cancelar</button></div><p class="small muted">Nada é gravado agora. O Divino confere datas, horários e choques, e você aprova.</p>`,
  );
  $("#ivgo").onclick = async () => {
    const b = $("#ivgo");
    let d;
    try {
      d = extrairJson($("#ivg").value);
    } catch (e) {
      $("#ivge").innerHTML = `<div class="note">${esc(e.message)}</div>`;
      return;
    }
    b.disabled = true;
    IV.plan = null;
    try {
      const r = await IVTOOLS()[1].execute({ itens: d.itens });
      await ivSave({
        plano: { ...IV.plan, via: "ChatGPT" },
        msgs: [
          ...(ivDoc().msgs || []),
          {
            q: "muricy",
            t: r.conflitos.length
              ? "Conferi o que veio do ChatGPT. Tem choque de horário, olha os avisos."
              : "Conferi o que veio do ChatGPT e não achei choque. Pode olhar.",
            h: new Date().toISOString(),
          },
        ].slice(-40),
      });
      IV.fail = "";
      logRun("muricy", "Muricy", "parcial", "Usou o plano B: proposta feita pelo ChatGPT e conferida pelo Divino");
      dlg.dirty = null;
      dlg.close();
      render();
      ivDown();
    } catch (e) {
      b.disabled = false;
      $("#ivge").innerHTML = `<div class="note">${esc(e.message || "Não consegui conferir.")}</div>`;
    }
  };
}

/* ================= saúde do Divino ================= */
function saudeCard() {
  const z = get("config", "zernio_sync"),
    b = bkDoc(),
    e7 = D.execucoes.filter((x) => x.agente === "Painel" && x.status === "erro" && x.quando >= addDays(today(), -6)),
    ruins = AGT.filter((a) => agState(a).bad);
  const cx = zConexao(),
    avisoZ = zAviso() || zAvisoSeguidores();
  const L = [
    [
      "Seus dados",
      db ? "good" : "warn",
      db ? "salvando" : "só prévia",
      db ? "Só você tem acesso." : "Nada é salvo nesta visualização.",
    ],
    [
      "Google Agenda",
      CAL.state === "ok" ? "good" : CAL.state === "error" ? "bad" : "",
      CAL.state === "ok" ? "conectada" : CAL.state === "error" ? "com problema" : "não conferida",
      CAL.state === "error" ? calErr(CAL.err || {}) : "Lê as duas agendas e grava só na oficial.",
    ],
    [
      "LinkedIn (Zernio)",
      cx.estado === "expirada"
        ? "bad"
        : cx.estado === "expirando" || avisoZ
          ? "warn"
          : z?.quando
            ? Date.now() - Date.parse(z.quando) < 2 * 864e5
              ? "good"
              : "warn"
            : "",
      cx.estado === "expirada"
        ? "conexão expirada"
        : cx.estado === "expirando"
          ? `expira em ${cx.fim}`
          : z?.quando
            ? "atualizado " + hm(z.quando)
            : "sem registro",
      avisoZ ||
        (cx.estado === "saudavel"
          ? `Conexão válida até ${cx.fim}. Só agenda ou muda post quando você confirma.`
          : "Validade da conexão não conferida. Só agenda ou muda post quando você confirma."),
    ],
    [
      "Agentes",
      TR.state === "ok" ? (ruins.length ? "bad" : "good") : "",
      TR.state === "ok" ? (ruins.length ? ruins.length + " com problema" : "tudo certo") : "sem status ao vivo",
      ruins.length ? ruins.map((a) => a.n).join(", ") : `${AGT.length} agentes no total.`,
    ],
    [
      "Cópia de segurança",
      b.quando ? "good" : "warn",
      bkBusy ? "fazendo agora" : b.quando ? "feita em " + br(b.quando).slice(0, 5) : "ainda não foi feita",
      b.quando ? `${b.itens} itens. Uma nova a cada ${BKDAYS} dias, quando você abre o painel.` : "A primeira acontece sozinha.",
    ],
    [
      "Erros na tela",
      e7.length ? "warn" : "good",
      e7.length ? `${e7.length} em 7 dias` : "nenhum em 7 dias",
      e7.length ? String(e7[0].resumo).slice(0, 140) : "Se algo quebrar, fica anotado aqui.",
    ],
  ];
  return `<section class="card saude"><div class="head"><h2>Saúde do Divino</h2><span class="sp"></span><button class="mini" data-a="bkagora"${!db || bkBusy ? " disabled" : ""}>Copiar agora</button><button class="mini" data-a="backup">Baixar arquivo</button><button class="mini" data-a="restaurar">Restaurar</button></div><div class="sgrid">${L.map(([n, c, s, d]) => `<div><b>${n}</b><span class="tag ${c}">${esc(s)}</span><div class="small muted">${esc(d)}</div></div>`).join("")}</div>
 <details><summary>O que o Divino pode e não pode fazer</summary><ul class="falta small"><li><b>Agenda:</b> cria, muda e apaga só depois que você confirma. A {{agenda2Rotulo}} nunca é alterada.</li><li><b>LinkedIn:</b> nenhum post sai sem a sua aprovação.</li><li><b>E-mail:</b> os agentes leem, marcam e arquivam, e a faxina manda promoções pra lixeira. Ninguém envia e-mail por você.</li><li><b>GitHub:</b> só leitura.</li><li><b>Vagas:</b> quem se candidata e responde é você.</li><li><b>Se algo falhar:</b> a agenda mostra a última cópia, a Muricy tenta outro modelo e depois o ChatGPT, e cada agente tem “Tentar de novo”. Nada disso grava sem o seu ok.</li><li><b>Acesso:</b> o painel é privado. Se um dia for compartilhar o link, fale comigo antes: aqui tem agenda e candidaturas.</li></ul></details></section>`;
}
let lmax = 12;
function logCard() {
  const log = [...D.execucoes]
    .filter((x) => (!F.agx || quem(x.agente) === F.agx) && (!F.agst || (RS[x.status]?.[1] || x.status) === F.agst) && match(x))
    .sort((a, b) => String(b.quando).localeCompare(String(a.quando)) || String(b.id).localeCompare(String(a.id)));
  return `<section class="card" style="margin-top:14px"><h2>O que aconteceu</h2>${filtros(sel("agx", "Quem", [...new Set(D.execucoes.map((x) => quem(x.agente)).filter(Boolean))].sort()) + sel("agst", "Resultado", ["deu certo", "com ressalvas", "falhou"]) + limpa("agx", "agst"))}${
    log.length
      ? `<div class="rows">${log
          .slice(0, lmax)
          .map((x) => {
            const [c, l] = RS[x.status] || ["warn", esc(x.status)],
              d = det(x.detalhes);
            return `<div><span class="tag ${c}">${l}</span><div class="t"><b>${esc(quem(x.agente))}</b> <span class="small muted">${br(x.quando)}</span><div class="small">${esc(x.resumo)}</div>${d ? `<details class="mais"><summary>Detalhes</summary>${d}</details>` : ""}</div></div>`;
          })
          .join(
            "",
          )}</div>${log.length > lmax ? `<div class="acts" style="margin-top:10px"><button data-a="lmais">Ver mais (${log.length - lmax})</button></div>` : ""}`
      : empty("Nada com esses filtros.")
  }</section>`;
}

/* ================= oportunidades ================= */
let ofr = "todas";
try {
  const t = localStorage.getItem("oportAba");
  if (t) ofr = t;
} catch {}
const OF = [
  ["todas", "Todas"],
  ["minhas", "Me interessam"],
  ["voluntariado", "Voluntariado"],
  ["comunidades", "Comunidades"],
  ["extensao", "Extensão"],
  ["mentoria", "Mentoria"],
];
const OFD = {
  todas: "Voluntariado, comunidades, extensão e mentoria num lugar só. O agente procura aos domingos.",
  minhas: "O que você marcou com “Tenho interesse”.",
  voluntariado: "Vagas voluntárias em tecnologia e em outras áreas.",
  comunidades: "Programas e grupos pra estudantes.",
  extensao: "Projetos de extensão da sua faculdade. Podem exigir matrícula.",
  mentoria: "Pra mentorar ou ser mentorada, de graça.",
};
function oportPage() {
  const ok = (x) => match(x) && (!F.modalidade || x.modalidade === F.modalidade) && (!F.setor || volSetor(x) === F.setor),
    fim = (x) => dropped(x) || x.status === "encerrada",
    mine = (x) => x.meu_status && !dropped(x),
    all = D.voluntariado.filter(ok),
    inn = (k) => (x) => k === "todas" || (k === "minhas" ? mine(x) : volFrente(x) === k);
  const gone = all.filter(fim),
    cur = OF.some((o) => o[0] === ofr) ? ofr : "todas",
    ord = { aberta: 0, "a abrir": 1, "a confirmar": 2, encerrada: 3 };
  const l = (F.vdesc ? gone : all.filter((x) => !fim(x) && (!F.vstatus || x.status === F.vstatus)))
    .filter(inn(cur))
    .sort((a, b) => (ord[a.status] ?? 2) - (ord[b.status] ?? 2) || String(a.prazo || "9").localeCompare(String(b.prazo || "9")));
  return (
    head(
      "Oportunidades",
      (gone.length || F.vdesc
        ? `<button data-a="vdesc">${F.vdesc ? "Voltar pras abertas" : `Encerradas e descartadas (${gone.length})`}</button>`
        : "") + `<button data-a="addvol" data-id="${VF[cur] ? cur : "voluntariado"}">+ Oportunidade</button>`,
    ) +
    `<div class="seg rtabs" role="group" aria-label="Tipo de oportunidade">${OF.map(([k, n]) => `<button type="button" data-a="ofr" data-id="${k}" aria-pressed="${k === cur}">${n} <small>${all.filter((x) => (F.vdesc ? fim(x) : !fim(x))).filter(inn(k)).length}</small></button>`).join("")}</div><p class="muted small evnote">${OFD[cur]}</p>` +
    filtros(
      (F.vdesc ? "" : sel("vstatus", "Inscrições", ["aberta", "a abrir", "a confirmar"])) +
        sel("setor", "Setor", ["Tecnologia", "Outros setores"]) +
        sel("modalidade", "Modalidade", uniq(D.voluntariado, "modalidade")) +
        limpa("vstatus", "setor", "modalidade"),
    ) +
    (l.length
      ? `<div class="grid">${l.map(card.voluntariado).join("")}</div>`
      : empty(
          cur === "minhas" ? "Você ainda não marcou nenhuma. Use “Tenho interesse” nas outras abas." : "Nada com esses filtros.",
        ))
  );
}

/* ---------- radar, voluntariado, quadro de eventos, novidades da agenda ---------- */
const HOT = 5;
const radarAll = () => [...D.topicos.map((x) => ({ ...x, _c: "topicos" })), ...D.ideias.map((x) => ({ ...x, _c: "ideias" }))];
const isHot = (x) =>
  x.tipo !== "repertorio" &&
  /^\d{4}-\d{2}-\d{2}$/.test(x.publicado || "") &&
  x.publicado >= addDays(today(), -HOT) &&
  x.publicado <= addDays(today(), 1);
const byNews = (a, b) =>
  String(b.publicado || "").localeCompare(String(a.publicado || "")) || num(b.relevancia) - num(a.relevancia) || byWeek(a, b);
const ago = (d) => {
  const n = Math.round((new Date(today() + "T12:00:00") - new Date(d + "T12:00:00")) / 864e5);
  return n <= 0 ? "hoje" : n === 1 ? "ontem" : `há ${n} dias`;
};
const hotTag = (x) => (isHot(x) ? `<span class="tag hot">🔥 ${ago(x.publicado)}</span>` : "");
let rtab = "";
try {
  rtab = localStorage.getItem("radar") || "";
} catch {}
const RTABS = [
  ["quentes", "Quentes", (x) => isHot(x)],
  ["tech", "Tecnologia", (x) => x._c === "topicos"],
  ["livros", "Livros", (x) => x.tipo === "livros"],
  ["ideias", "Outras ideias", (x) => x._c === "ideias" && x.tipo !== "livros"],
  ["esp", "Espontâneas", (x) => false],
  ["notas", "Minhas notas", (x) => false],
  ["banco", "Banco de ideias", (x) => false],
  ["importacao", "Importação", (x) => false],
];
const SEM_FILTRO = ["esp", "notas", "banco", "importacao"];
const espList = () =>
  D.rascunhos
    .filter((r) => isOpt(r) && (!r.dia_sugerido || r.dia_sugerido >= today()))
    .sort((a, b) => String(a.dia_sugerido || "9").localeCompare(String(b.dia_sugerido || "9")) || num(a.opcao) - num(b.opcao));
const valTag = (r) =>
  r.subtipo === "dica técnica"
    ? /não testad/i.test(r.validacao || "") || !r.validacao
      ? '<span class="tag warn">não testada</span>'
      : '<span class="tag good">conferida</span>'
    : "";
const espCard = (r) =>
  `<article class="card item"><div><span class="tag blue">${esc(r.subtipo || "espontânea")}</span>${valTag(r)}</div><p style="white-space:pre-line">${esc(r.linkedin)}</p>${r.demo ? `<p class="muted small"><b>Demonstração:</b> ${esc(r.demo)}</p>` : ""}${r.validacao ? `<p class="muted small"><b>Conferência:</b> ${esc(r.validacao)}</p>` : ""}<div class="acts"><button class="mini gold" data-a="escolher" data-id="${esc(r.id)}">Escolher esta</button>${act("drop", "rascunhos", r.id, "Descartar")}<button class="mini" data-a="texto" data-id="${esc(r.id)}" data-canal="linkedin">Abrir</button></div></article>`;
function espBody() {
  const l = espList();
  if (!l.length) return empty("Nenhuma espontânea esperando. O {{apelido}} manda as pautas da semana no sábado.");
  const days = [...new Set(l.map((r) => r.dia_sugerido || ""))];
  return (
    `<p class="muted small">Escolha uma por dia. Escolher descarta as outras do mesmo dia.</p>` +
    days
      .map(
        (d) =>
          `<h3 style="margin:14px 0 6px">${d ? dayName(d) : "Sem dia"}</h3><div class="grid">${l
            .filter((r) => (r.dia_sugerido || "") === d)
            .map(espCard)
            .join("")}</div>`,
      )
      .join("")
  );
}
function radarPage() {
  const all = fresh(radarAll()),
    old = F.status ? 0 : radarAll().filter(stale).length;
  const cur = RTABS.find((r) => r[0] === rtab) || RTABS[all.some(isHot) ? 0 : 1],
    items = all.filter((x) => cur[2](x) && (cur[0] !== "ideias" || !F.tipo || x.tipo === F.tipo)).sort(byNews);
  const none = {
    esp: "",
    quentes: `Nada publicado nos últimos ${HOT} dias. Veja as outras abas.`,
    tech: "Nada novo por aqui. As pautas do {{pauteiro}} chegam no sábado.",
    livros: "Nenhuma notícia de livros agora. As pautas do {{pauteiro}} chegam no sábado.",
    ideias: "Nada novo por aqui. As pautas do {{pauteiro}} chegam no sábado.",
  }[cur[0]];
  return (
    head(
      "Radar",
      (old && !SEM_FILTRO.includes(cur[0])
        ? `<button data-a="antigos" aria-pressed="${!!F.old}">${F.old ? "Esconder" : "Ver"} antigos (${old})</button>`
        : "") +
        (SEM_FILTRO.includes(cur[0]) ? "" : sel("status", "Status", ["novo", "salvo", "usado", "descartado"])) +
        limpa("status", "tipo") +
        (cur[0] === "ideias" ? sel("tipo", "Tipo", ["mercado", "repertorio", "humor"]) : "") +
        (cur[0] === "notas"
          ? `<button data-a="add" data-c="notas">+ Nota</button>`
          : SEM_FILTRO.includes(cur[0])
            ? ""
            : cur[0] === "tech"
              ? `<button data-a="add" data-c="topicos">+ Tópico</button>`
              : `<button data-a="add" data-c="ideias">+ Ideia</button>`),
    ) +
    `<div class="seg rtabs" role="group" aria-label="Assunto do radar">${RTABS.map(([k, l, f]) => `<button type="button" data-a="radar" data-id="${k}" aria-pressed="${cur[0] === k}">${l} <small>${k === "importacao" ? imp.quantos() : k === "banco" ? ed.quantasNoBanco() : k === "esp" ? espList().length : k === "notas" ? D.notas.filter(match).length : all.filter(f).length}</small></button>`).join("")}</div>` +
    (cur[0] === "quentes"
      ? `<p class="muted small">Só o que foi publicado nos últimos ${HOT} dias, do mais novo pro mais antigo.</p>`
      : old && !F.old && !SEM_FILTRO.includes(cur[0])
        ? '<p class="muted small">Novidades com mais de duas semanas saem daqui sozinhas. Nada é apagado, e o que você salvou continua.</p>'
        : "") +
    (cur[0] === "notas"
      ? list(
          "notas",
          D.notas
            .filter(match)
            .sort((a, b) => (b.fixada === "sim") - (a.fixada === "sim") || String(b.criado).localeCompare(String(a.criado))),
          "Nenhuma nota ainda. Teve uma ideia? Toque em “+ Capturar” no topo, em qualquer tela.",
        )
      : cur[0] === "esp"
        ? espBody()
        : cur[0] === "banco"
          ? ed.banco()
          : cur[0] === "importacao"
            ? imp.tela()
            : items.length
              ? `<div class="grid">${items.map((x) => card[x._c](x)).join("")}</div>`
              : empty(none))
  );
}
const dropped = (x) => x.meu_status === "não quero";
const norm_ = (t) =>
  String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
const volSetor = (x) => (x.setor === "Outros setores" ? "Outros setores" : "Tecnologia");
const VF = {
  voluntariado: ["Voluntariado", "Voluntariado", "+ Vaga"],
  comunidades: ["Comunidades estudantis", "Comunidade estudantil", "+ Comunidade"],
  extensao: ["Extensão universitária", "Extensão universitária", "+ Projeto"],
  mentoria: ["Mentoria em tecnologia", "Mentoria", "+ Programa"],
};
const volFrente = (x) => {
  const a = norm_(x.area);
  if (a.includes("estudantil")) return "comunidades";
  if (a.includes("extens")) return "extensao";
  if (a.startsWith("mentoria")) return "mentoria";
  if (a === "voluntariado tech") return "voluntariado";
  if (/^mentoria/.test(norm_(x.acao)) || /-mentoria$/.test(x.id || "")) return "mentoria";
  return "voluntariado";
};
let etab = "proximos";
try {
  const t = localStorage.getItem("eventosAba");
  if (["proximos", "meus", "semdata", "desafios"].includes(t)) etab = t;
} catch {}
const EVT = [
  ["proximos", "Próximos"],
  ["meus", "Meus"],
  ["semdata", "Sem data"],
  ["desafios", "Hackathons e desafios"],
];
const MESES = [
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
  ],
  MESC = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const ymd = /^\d{4}-\d{2}-\d{2}$/;
const isChal = (x) => x.tipo === "Hackathon" || x.tipo === "Desafio ou concurso";
const p2 = (n) => String(n).padStart(2, "0");
function evEnd(x) {
  if (isChal(x)) return [x.data_fim, x.prazo, x.data_inicio].find((v) => ymd.test(v || "")) || "";
  if (ymd.test(x.data_fim || "")) return x.data_fim;
  const st = x.data_inicio;
  if (!ymd.test(st || "")) return "";
  const t = String(x.data_texto || ""),
    y = +st.slice(0, 4);
  let m, mm, dd;
  if ((m = t.match(/(\d{1,2})\/(\d{1,2})\s*[–-]\s*(\d{1,2})\/(\d{1,2})/))) {
    mm = m[4];
    dd = m[3];
  } else if ((m = t.match(/(\d{1,2})\s*[–-]\s*(\d{1,2})\/(\d{1,2})/))) {
    mm = m[3];
    dd = m[2];
  } else return st;
  let e = y + "-" + p2(mm) + "-" + p2(dd);
  if (e < st) e = y + 1 + "-" + p2(mm) + "-" + p2(dd);
  return e;
}
const evPast = (x) => {
  const e = evEnd(x);
  return !!e && e < today();
};
const evDrop = (x) => x.status === "Cancelado" || x.meu_status === "não vou";
const evDay = (x) => (isChal(x) ? x.prazo || x.data_inicio || "" : x.data_inicio || "");
const PRIO = { Alta: 0, Média: 1, Baixa: 2 };
function evGroups() {
  const base = D.eventos.filter(
    (x) =>
      match(x) && (!F.efmt || x.formato === F.efmt) && (!F.pago || x.pago === F.pago) && (!F.prio || x.prioridade === F.prio),
  );
  const live = (x) => !evPast(x) && !evDrop(x),
    ev = base.filter((x) => !isChal(x));
  return {
    proximos: ev.filter((x) => live(x) && x.data_inicio),
    meus: base.filter((x) => live(x) && (x.meu_status === "quero ir" || x.meu_status === "inscrita")),
    semdata: ev.filter((x) => live(x) && !x.data_inicio),
    desafios: base.filter((x) => isChal(x) && live(x)),
    antigos: base.filter((x) => evPast(x) || evDrop(x)),
  };
}
const daysTo = (d) => Math.round((new Date(d + "T12:00:00") - new Date(today() + "T12:00:00")) / 864e5);
function evLeft(x) {
  const ch = isChal(x),
    d = evDay(x);
  if (!ymd.test(d || "")) return "";
  const n = daysTo(d);
  if (!ch && x.data_inicio < today() && !evPast(x)) return '<span class="tag good">acontecendo agora</span>';
  if (n < 0) return ch ? '<span class="tag warn">prazo encerrado</span>' : "";
  const t =
    n === 0 ? (ch ? "último dia" : "hoje") : n === 1 ? (ch ? "falta 1 dia" : "amanhã") : ch ? `faltam ${n} dias` : `em ${n} dias`;
  return n <= 45 ? `<span class="tag ${n <= 7 ? "warn" : "good"}">${t}</span>` : "";
}
const evChips = (x) =>
  `<div class="evset" role="group" aria-label="Meu status em ${esc(x.nome)}">${[
    ["quero ir", "Quero ir"],
    ["inscrita", "Inscrita"],
    ["não vou", "Não vou"],
  ]
    .map(
      ([v, l]) =>
        `<button type="button" class="chip" data-a="evset" data-id="${esc(x.id)}" data-v="${v}" aria-pressed="${x.meu_status === v}">${l}</button>`,
    )
    .join("")}</div>`;
function evRow(x) {
  const ch = isChal(x),
    d = evDay(x),
    ok = ymd.test(d || ""),
    mine = x.meu_status === "quero ir" || x.meu_status === "inscrita";
  const meta = [
    ch
      ? esc(x.tipo) + (x.prazo ? " · prazo " + br(x.prazo) : "")
      : x.data_texto && x.data_texto !== "A confirmar"
        ? esc(x.data_texto)
        : "",
    esc(x.formato),
    x.local && x.local !== "Online" ? esc(x.local) : "",
    esc(x.pago),
  ]
    .filter(Boolean)
    .join(" · ");
  return `<article class="evr${mine ? " mine" : ""}${evPast(x) || evDrop(x) ? " gone" : ""}"><div class="evd"><b>${ok ? +d.slice(8) : "–"}</b><span>${ok ? MESC[+d.slice(5, 7) - 1] : "a definir"}</span></div><div class="evb"><h3>${esc(x.nome)}</h3><div class="small muted">${meta}</div>${ch && x.premio ? `<div class="small"><b>Prêmio:</b> ${esc(x.premio)}</div>` : ""}${x.como_ajuda ? `<div class="small evh">${esc(x.como_ajuda)}</div>` : ""}${!ok && x.obs ? `<div class="small muted">${esc(String(x.obs).slice(0, 130))}${String(x.obs).length > 130 ? "…" : ""}</div>` : ""}<div class="acts">${evLeft(x)}${x.prioridade === "Alta" ? '<span class="tag blue">prioridade alta</span>' : ""}${link(x.site, "site")} ${agBtn("eventos", x, d)} ${act("edit", "eventos", x.id, "Editar")}</div></div>${evChips(x)}</article>`;
}
const evMonthName = (k) => (k ? MESES[+k.slice(5, 7) - 1] + " de " + k.slice(0, 4) : "Sem data definida");
function evByMonth(a) {
  const m = {};
  a.slice()
    .sort(
      (p, q) =>
        (evDay(p) || "9").localeCompare(evDay(q) || "9") ||
        (PRIO[p.prioridade] ?? 3) - (PRIO[q.prioridade] ?? 3) ||
        String(p.nome).localeCompare(String(q.nome)),
    )
    .forEach((x) => {
      const d = evDay(x),
        k = ymd.test(d) ? d.slice(0, 7) : "";
      (m[k] ??= []).push(x);
    });
  return Object.entries(m).sort((p, q) => (p[0] || "9").localeCompare(q[0] || "9"));
}
const evGroup = (a) =>
  evByMonth(a)
    .map(
      ([k, l]) =>
        `<section class="evg"><h2 class="evm">${evMonthName(k)}</h2><div class="card evlist">${l.map(evRow).join("")}</div></section>`,
    )
    .join("");
const evFlat = (a) =>
  `<div class="card evlist">${a
    .slice()
    .sort((p, q) => (PRIO[p.prioridade] ?? 3) - (PRIO[q.prioridade] ?? 3) || String(p.nome).localeCompare(String(q.nome)))
    .map(evRow)
    .join("")}</div>`;
const EVNOTE = {
  proximos: "Eventos com data confirmada. Marque “Quero ir” e eles entram em Meus.",
  meus: "Os que você marcou como “Quero ir” ou “Inscrita”.",
  semdata: "Ainda sem data. O agente reverifica toda segunda-feira.",
  desafios: "Dá pra participar enviando um projeto ou app, em ordem de prazo. O agente procura toda quarta.",
};
const EVNONE = {
  proximos: "Nenhum evento com data confirmada nesse filtro.",
  meus: "Você ainda não marcou nenhum. Use “Quero ir” nos outros grupos.",
  semdata: "Nenhum evento sem data nesse filtro.",
  desafios: "Nenhum hackathon ou desafio aberto agora. O agente procura toda quarta.",
};
function eventosPage() {
  const g = evGroups(),
    old = !!F.evold,
    list = old ? g.antigos : g[etab];
  const body = !list.length
    ? empty(old ? "Nada passado ou descartado." : EVNONE[etab])
    : old || etab === "semdata"
      ? etab === "semdata" && !old
        ? evFlat(list)
        : evGroup(list)
      : evGroup(list);
  return (
    head(
      old ? "Passados e descartados" : "Eventos",
      (g.antigos.length || old
        ? `<button data-a="evold" aria-pressed="${old}">${old ? "Voltar" : `Ver passados e descartados (${g.antigos.length})`}</button>`
        : "") + `<button data-a="evadd">+ ${etab === "desafios" ? "Hackathon" : "Evento"}</button>`,
    ) +
    (old
      ? ""
      : `<div class="seg rtabs" role="group" aria-label="Grupos de eventos">${EVT.map(([k, l]) => `<button type="button" data-a="evtab" data-id="${k}" aria-pressed="${etab === k}">${l} <small>${g[k].length}</small></button>`).join("")}</div><p class="muted small evnote">${EVNOTE[etab]}</p>`) +
    `<div class="head" style="margin:0 0 4px">${sel("efmt", "Formato", ["presencial", "online"])}${sel("pago", "Valor", uniq(D.eventos, "pago"))}${sel("prio", "Prioridade", ["Alta", "Média", "Baixa"])}${limpa("efmt", "pago", "prio")}</div>` +
    body
  );
}
function agendaNews() {
  const c = get("config", "agenda_novidades");
  if (!c || !Array.isArray(c.itens) || !c.itens.length || c.visto === c.rodada) return "";
  const L = { novo: "Novo", mudou: "Mudou", saiu: "Saiu", atencao: "Atenção" };
  return `<section class="card agnews"><div class="head"><h2>Novidades na sua agenda</h2><span class="sp"></span><button type="button" class="mini" data-a="vi">Já vi</button></div><div class="rows">${c.itens
    .slice(0, 12)
    .map(
      (i) =>
        `<div><span class="tag ${i.tipo === "novo" ? "good" : i.tipo === "mudou" ? "blue" : "warn"}">${L[i.tipo] || "Novo"}</span><div class="t"><b>${esc(i.titulo)}</b><div class="small muted">${i.data ? br(i.data).slice(0, 5) : ""}${i.hora ? ", " + esc(i.hora) : ""}${i.nota ? ". " + esc(i.nota) : ""}</div></div></div>`,
    )
    .join(
      "",
    )}</div>${c.itens.length > 12 ? `<p class="small muted">E mais ${c.itens.length - 12}.</p>` : ""}<p class="small muted">Visto pelo agente da Agenda em ${br(c.quando)}.</p></section>`;
}

/* ---------- o que fazer hoje ---------- */
const WD = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
const when = (d) => {
  if (!d) return "sem data marcada";
  const t = today(),
    s = br(d).slice(0, 5);
  return d === t
    ? "sai hoje"
    : d === addDays(t, 1)
      ? "sai amanhã, " + s
      : d < t
        ? "era pra " + WD[dow(d)] + ", " + s
        : "sai " + WD[dow(d)] + ", " + s;
};
function todos() {
  const t = today(),
    soon = addDays(t, 3),
    out = [];
  const add = (k, o) => out.push({ k, ...o, now: o.now ?? (!!o.due && o.due <= soon) });
  D.rascunhos
    .filter((r) => r.status !== "descartado" && !isOpt(r))
    .forEach((r) => {
      const info = channels(r)
        .filter((c) => c === "linkedin" || r[c + "_status"] !== "cancelado")
        .map((c) => {
          const li = c === "linkedin",
            st = (li ? r.status : r[c + "_status"]) || "rascunho",
            due = (li ? r.agendar_data : r[c + "_data"]) || r.dia_sugerido || "";
          const open_ = li ? !["agendado", "publicado"].includes(st) : st !== "publicado";
          return { c, li, st, due, open_, n: open_ ? gaps(r[c], li ? r.primeiro_comentario : r[c + "_titulo"]).length : 0 };
        });
      const li = info.find((x) => x.li),
        name = r.titulo || "Post sem título",
        base = { id: r.id };
      if (r.status === "agendado" && passed(r))
        add("confirmar", {
          ...base,
          canal: "linkedin",
          due: r.agendar_data,
          now: true,
          cls: "late",
          title: "Esse já foi ao ar? " + name,
          sub: "Estava marcado pra " + whenTxt(r),
          btn: "Confirmar",
        });
      const g = info.filter((x) => x.n);
      if (g.length) {
        const total = g.reduce((a, x) => a + x.n, 0),
          due =
            g
              .map((x) => x.due)
              .filter(Boolean)
              .sort()[0] || "";
        add("preencher", {
          ...base,
          canal: g[0].c,
          due,
          cls: due && due < t ? "late" : "fill",
          title: `Preencher ${total} ${total > 1 ? "trechos" : "trecho"}: ${name}`,
          sub: `${when(due)}. ${g.map((x) => CH[x.c] + " " + x.n).join(", ")}`,
          btn: "Preencher",
        });
      }
      if (li.st === "rascunho" && !li.n)
        add("aprovar", {
          ...base,
          canal: "linkedin",
          due: li.due,
          cls: li.due && li.due < t ? "late" : "",
          title: (String(r.linkedin || "").trim() ? "Revisar e aprovar: " : "Escrever o texto: ") + name,
          sub: "LinkedIn, " + when(li.due),
          btn: String(r.linkedin || "").trim() ? "Revisar" : "Escrever",
        });
      if (li.st === "aprovado")
        add("agendar", {
          ...base,
          canal: "linkedin",
          due: li.due,
          cls: li.due && li.due < t ? "late" : "",
          title: "Agendar post: " + name,
          sub: "Texto aprovado, " + when(li.due),
          btn: "Agendar",
        });
      info
        .filter((x) => !x.li && x.st !== "publicado" && !x.n && x.due && x.due <= t)
        .forEach((x) =>
          add("publicar", {
            ...base,
            canal: x.c,
            due: x.due,
            now: true,
            cls: x.due < t ? "late" : "",
            title: `${x.st === "agendado" ? "Confirmar publicação no" : "Publicar no"} ${CH[x.c]}: ${name}`,
            sub: when(x.due),
            btn: "Abrir texto",
          }),
        );
    });
  [...new Set(D.rascunhos.filter(isOpt).map((r) => r.dia_sugerido))]
    .filter((d) => d && d >= t)
    .forEach((d) => {
      const n = D.rascunhos.filter((r) => isOpt(r) && r.dia_sugerido === d).length;
      add("escolher", {
        id: d,
        due: d,
        now: d <= addDays(t, 1),
        cls: "",
        title: `Escolher a espontânea de ${WD[dow(d)]}: ${n} ${n > 1 ? "opções" : "opção"}`,
        sub: when(d) + (d >= DIARIO && !postsOn(d).length ? ". O dia ainda está sem post." : ". Opcional, pode pular."),
        btn: "Ver",
      });
    });
  {
    const v = emptyDays();
    if (v.length)
      add("semposto", {
        id: v[0],
        due: v[0],
        now: v[0] <= addDays(t, 2),
        cls: "fill",
        title: v.length > 1 ? `${v.length} dias sem post nos próximos 7` : `Sem post pra ${WD[dow(v[0])]}`,
        sub: v.map((d) => WD[dow(d)] + " " + br(d).slice(0, 5)).join(", "),
        btn: "Resolver",
      });
  }
  pending().forEach((r) =>
    add("medir", {
      id: r.id,
      due: pubDate(r),
      now: true,
      cls: "num",
      title: "Registrar os números: " + (r.titulo || "post"),
      sub: "No ar desde " + br(pubDate(r)).slice(0, 5),
      btn: "Registrar",
    }),
  );
  {
    const last = [...D.seguidores].sort((a, b) => String(a.data).localeCompare(String(b.data))).at(-1);
    if (!last || last.data <= addDays(t, -7))
      add("seguidores", {
        id: "",
        due: t,
        now: !!last,
        cls: "num",
        title: "Anotar o total de seguidores",
        sub: last ? "A última anotação foi em " + br(last.data).slice(0, 5) : "Sem nenhuma anotação ainda",
        btn: "Anotar",
      });
  }
  {
    const wk = curWeek();
    if (mcp && wd(t) <= 1 && get("config", "agenda")?.ultima !== wk)
      out.push({
        k: "semana",
        id: "",
        due: t,
        now: true,
        cls: "fill",
        title: "Montar a semana com a Muricy",
        sub: "de " + br(wk).slice(0, 5) + " a " + br(addDays(wk, 7)).slice(0, 5),
        btn: "Conversar",
      });
  }
  vagas()
    .filter(VT.responder[1])
    .forEach((v) =>
      add("vresponder", {
        id: v.id,
        due: v.prazo || t,
        now: true,
        cls: "late",
        title: (v.resposta_status === "responder" ? "Responder: " : "Resolver: ") + (v.empresa || v.cargo),
        sub: v.detalhe || v.cargo || "Recrutador esperando",
        btn: "Ver",
      }),
    );
  {
    const nv = vagas().filter((v) => v.status === "avaliar" && v.analisada >= addDays(t, -1)),
      n = nv.length,
      ms = nv.filter((v) => vstack(v) === MINHA).length;
    if (n)
      add("vnovas", {
        id: "",
        due: t,
        now: true,
        cls: "",
        title: n === 1 ? "1 vaga nova pra olhar" : `${n} vagas novas pra olhar`,
        sub: ms ? `${ms} de PHP, Laravel ou Vue, no começo da lista` : "Nenhuma de PHP, Laravel ou Vue desta vez",
        btn: "Ver",
      });
  }
  {
    const b = AGT.filter((a) => agState(a).bad);
    if (b.length)
      add("agruim", {
        id: "",
        due: t,
        now: true,
        cls: "late",
        title: b.length === 1 ? `Agente com problema: ${b[0].n}` : `${b.length} agentes com problema`,
        sub: b.map((a) => a.n + " " + agState(a).l).join(", "),
        btn: "Ver",
      });
  }
  {
    const c = choques();
    if (c.length)
      add("choque", {
        id: "",
        due: c[0][0].date < t ? c[0][0].date : t,
        now: true,
        cls: "late",
        title: c.length === 1 ? "Dois compromissos no mesmo horário" : `${c.length} choques de horário na agenda`,
        sub: [...new Set(c.map((x) => dayTitle(x[0].date)))].join("; "),
        btn: "Ver",
      });
  }
  {
    const e = expo(),
      wk = curWeek();
    if (e?.inicio && t >= e.inicio && t <= e.fim && !(e.checkins || []).some((c) => c.semana === wk))
      add("checkin", {
        id: "",
        due: addDays(wk, 6),
        now: wd(t) >= 5,
        cls: "num",
        title: "Check-in das espontâneas",
        sub: "Duas notas rápidas, 30 segundos. Sem isso a avaliação final fica incompleta",
        btn: "Responder",
      });
  }
  if (wd(t) === 0 && get("config", "resumo")?.ultima !== wkKey())
    add("fechar", {
      id: "",
      due: t,
      now: true,
      cls: "fill",
      title: "Fechar a semana",
      sub: "Entrevistas, prazos, posts e agentes numa tela só. Uns 5 minutos",
      btn: "Abrir",
    });
  {
    const l = limiteUsd();
    if (l) {
      const v = custos(30).total;
      if (v >= l * 0.8)
        add("custo", {
          id: "",
          due: t,
          now: true,
          cls: v >= l ? "late" : "fill",
          title: v >= l ? "Os agentes passaram do limite de custo" : "Os agentes estão perto do limite de custo",
          sub: `${din(v)} de ${din(l)} em 30 dias`,
          btn: "Ver",
        });
    }
  }
  const order = [
    "custo",
    "choque",
    "fechar",
    "vresponder",
    "agruim",
    "vnovas",
    "semana",
    "confirmar",
    "publicar",
    "preencher",
    "aprovar",
    "escolher",
    "semposto",
    "agendar",
    "checkin",
    "medir",
    "seguidores",
  ];
  out.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || order.indexOf(a.k) - order.indexOf(b.k));
  return { now: out.filter((x) => x.now), next: out.filter((x) => !x.now) };
}
const todoRow = (x, first) =>
  `<li class="${x.cls || ""}"><i aria-hidden="true"></i><div><b>${esc(x.title)}</b><span>${esc(x.sub[0].toUpperCase() + x.sub.slice(1))}</span></div><button class="${first ? "gold" : ""}" data-a="fazer" data-k="${x.k}" data-id="${esc(x.id)}" data-canal="${x.canal || ""}">${x.btn}</button></li>`;
function todayBlock() {
  const { now, next } = todos();
  return `<section class="card todo" aria-label="O que fazer">${now.length ? `<ul>${now.map((x, i) => todoRow(x, !i)).join("")}</ul>` : `<p class="free">${arte("feliz")}<span>Nada urgente. ${next.length ? "Se quiser, dá pra adiantar o que está logo abaixo." : "Aproveita ✦"}</span></p>`}${next.length ? `<details id="adiantar"${F.adiantar ? " open" : ""}><summary>Dá pra adiantar (${next.length})</summary><ul>${next.map((x) => todoRow(x)).join("")}</ul></details>` : ""}</section>`;
}
function followers() {
  open(
    `<h2>Quantos seguidores hoje?</h2><div class="followform"><input type="number" min="0" step="1" inputmode="numeric" aria-label="Total de seguidores hoje" placeholder="Total"><button type="button" class="primary" id="sg">Anotar</button></div>`,
  );
  const i = $("input", dlg);
  i.focus();
  const go = async () => {
    const n = Math.floor(Number(i.value));
    if (i.value === "" || !(n >= 0)) return toast("Digite o total de seguidores.");
    if (await save("seguidores", today(), { data: today(), total: n })) {
      dlg.close();
      toast("Anotado");
    }
  };
  $("#sg").onclick = go;
  i.onkeydown = (e) => {
    if (e.key === "Enter") go();
  };
}

/* ---------- restaurar backup ---------- */
const stable = (v) =>
  Array.isArray(v)
    ? "[" + v.map(stable).join(",") + "]"
    : v && typeof v === "object"
      ? "{" +
        Object.keys(v)
          .sort()
          .map((k) => JSON.stringify(k) + ":" + stable(v[k]))
          .join(",") +
        "}"
      : JSON.stringify(v);
function readBackup(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error("Esse arquivo não é um JSON válido.");
  }
  const plain = (x) => x && typeof x === "object" && !Array.isArray(x),
    cols = plain(j) ? COLS.filter((c) => Array.isArray(j[c])) : [];
  if (!cols.length) throw new Error("Não parece um backup deste painel.");
  const missing = [],
    changed = [];
  let same = 0,
    bad = 0;
  cols.forEach((c) =>
    j[c].forEach((x) => {
      if (!plain(x) || typeof x.id !== "string" || !/^[^\/]{1,200}$/.test(x.id) || x.id === "." || x.id === "..") {
        bad++;
        return;
      }
      const old = D[c].find((y) => y.id === x.id);
      if (!old) missing.push([c, x]);
      else if (stable(old) !== stable(x)) changed.push([c, x]);
      else same++;
    }),
  );
  return { missing, changed, same, bad };
}
function restore() {
  if (db && loaded.size < COLS.length) return toast("Espere os dados terminarem de carregar.");
  open(
    `<h2>Restaurar um backup</h2><p class="muted">Antes de gravar, o painel mostra o que vai mudar. Nada é apagado.</p>${
      db && (bkDoc().a || bkDoc().b)
        ? `<div class="acts">${["a", "b"]
            .filter((k) => bkDoc()[k])
            .sort((p, q2) => String(bkDoc()[q2].quando).localeCompare(String(bkDoc()[p].quando)))
            .map((k) => `<button type="button" class="bka" data-slot="${k}">Usar a cópia de ${br(bkDoc()[k].quando)}</button>`)
            .join("")}</div><p class="small muted">Ou escolha um arquivo:</p>`
        : ""
    }<input type="file" id="bkf" accept=".json,application/json" aria-label="Arquivo de backup"><div id="bkr" aria-live="polite"></div>`,
  );
  dlg.querySelectorAll(".bka").forEach(
    (b) =>
      (b.onclick = async () => {
        b.disabled = true;
        let j;
        try {
          j = JSON.stringify(await readAuto(b.dataset.slot));
        } catch (e) {
          $("#bkr").innerHTML = `<div class="note">${esc(e.message || "Não consegui ler essa cópia.")}</div>`;
          b.disabled = false;
          return;
        }
        b.disabled = false;
        mostra(async () => j);
      }),
  );
  $("#bkf").onchange = (e) => {
    const f = e.target.files[0];
    if (f) mostra(() => f.text());
  };
  const mostra = async (ler) => {
    const box = $("#bkr");
    let p;
    try {
      p = readBackup(await ler());
    } catch (err) {
      box.innerHTML = `<div class="note">${esc(err.message)}</div>`;
      return;
    }
    const list = (a) =>
      Object.entries(a.reduce((m, [c]) => ((m[c] = (m[c] || 0) + 1), m), {}))
        .map(([c, n]) => `${c}: ${n}`)
        .join(", ");
    box.innerHTML = `<div class="rows"><div><div class="t"><b>${p.missing.length} ${p.missing.length === 1 ? "item que não está" : "itens que não estão"} no painel</b><div class="small muted">${esc(list(p.missing)) || "nenhum"}</div></div></div><div><div class="t"><b>${p.changed.length} diferente(s) do que está no painel</b><div class="small muted">${esc(list(p.changed)) || "nenhum"}</div></div></div><div><div class="t small muted">${p.same} igual(is)${p.bad ? `, ${p.bad} ignorado(s) por estarem incompletos` : ""}</div></div></div>${p.changed.length ? '<label class="small" style="display:flex;gap:8px;align-items:flex-start;margin-top:10px"><input type="checkbox" id="bko"><span>Também voltar os diferentes pra versão do backup. O que você mudou depois dele nesses itens se perde.</span></label>' : ""}<div class="acts" style="margin-top:12px"><button type="button" class="primary" id="bkg">Restaurar</button><button type="button" data-x>Cancelar</button></div>`;
    const btn = $("#bkg"),
      ow = $("#bko"),
      pick = () => (ow?.checked ? [...p.missing, ...p.changed] : p.missing),
      lab = () => {
        const n = pick().length;
        btn.textContent = n ? `Restaurar ${n} ${n > 1 ? "itens" : "item"}` : "Nada pra restaurar";
        btn.disabled = !n;
      };
    lab();
    if (ow) ow.onchange = lab;
    btn.onclick = async () => {
      const todo = pick();
      btn.disabled = true;
      if (ow) ow.disabled = true;
      $("#bkf").disabled = true;
      let ok = 0,
        fail = 0;
      for (const [c, x] of todo) {
        btn.textContent = `Restaurando ${ok + fail + 1} de ${todo.length}…`;
        if (await save(c, x.id, x)) ok++;
        else fail++;
        await new Promise((z) => setTimeout(z, db ? 120 : 0));
      }
      dlg.close();
      toast(`${ok} restaurado(s)${fail ? `, ${fail} falharam. Tente de novo.` : ""}`);
    };
  };
}

/* ---------- widgets da visão geral ---------- */
/* Posts todos os dias a partir de DIARIO. edWeek: segunda da semana mostrada (no domingo, já a próxima). */
const DIARIO = CONFIG.postsDiariosDesde,
  DIACAT = ["novidade", ESP, "artigo", ESP, "projeto", ESP, ESP];
let edOff = 0;
const monday = () => addDays(today(), -dow(today()));
const edWeek = () => addDays(monday(), (dow(today()) === 6 ? 7 : 0) + edOff * 7);
const postDay = (r) => r.agendar_data || r.dia_sugerido || r.publicado_em || "";
const postsOn = (d) => D.rascunhos.filter((r) => r.status !== "descartado" && !isOpt(r) && postDay(r) === d);
const optsOn = (d) => D.rascunhos.filter((r) => isOpt(r) && r.dia_sugerido === d);
const radarOn = (d) => radarAll().filter((x) => x.dia_sugerido === d && ["novo", "salvo"].includes(x.status || "novo"));
const emptyDays = () => {
  const t = today();
  return [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(t, n)).filter((d) => d >= DIARIO && !postsOn(d).length && !optsOn(d).length);
};
function week() {
  const m = edWeek(),
    t = today(),
    days = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(m, n)),
    ok = days.filter((d) => postsOn(d).length).length;
  return `<div class="edhead"><div><b>${br(m).slice(0, 5)} a ${br(days[6]).slice(0, 5)}</b> <span class="muted small">${ok} de 7 dias com post</span></div><div class="seg" role="group" aria-label="Mudar de semana"><button type="button" data-a="edsem" data-id="-1" aria-label="Semana anterior">‹</button><button type="button" data-a="edsem" data-id="0">Hoje</button><button type="button" data-a="edsem" data-id="1" aria-label="Próxima semana">›</button></div></div><div class="week7">${days.map((d, i) => edDay(d, i, t)).join("")}</div>`;
}
const TOM = ["", "", "blue", "gold", "good"];
/** Um cartão da semana: situação, horário, título e a próxima ação, que abre direto no passo certo. */
const cartaoDaSemana = ({ situacao, tom = "", hora, titulo, attrs, botao }) =>
  `<div class="edp"><div><span class="tag ${tom}">${esc(situacao)}</span>${hora ? ` <b>${esc(hora)}</b>` : ""}</div><a href="#" ${attrs}>${esc(titulo)}</a>${botao || ""}</div>`;
function semanaPost(x) {
  const passo = passoDaPauta(x),
    acao = acaoDaPauta(x),
    abre = `data-a="passo" data-id="${esc(x.id)}"`;
  return cartaoDaSemana({
    situacao: situacaoDaPauta(x),
    tom: TOM[passo],
    hora: x.agendar_hora || planoDaPauta(x, D.importados).hora,
    titulo: x.titulo || String(x.linkedin || "Sem título").slice(0, 50),
    attrs: abre,
    botao: `<button type="button" class="mini" ${abre}>${NOME_DA_ACAO[acao]}</button>`,
  });
}
function semanaRadar(x) {
  const abre = `data-c="${x._c}" data-id="${esc(x.id)}"`;
  return cartaoDaSemana({
    situacao: x.muse_tipo === "planejamento" ? "Planejamento" : "Pauta",
    hora: planoDaPauta(x, D.importados).hora,
    titulo: x.titulo,
    attrs: `data-a="verpauta" ${abre}`,
    botao: `<button type="button" class="mini" data-a="aceitar" ${abre}>Aceitar pauta</button>`,
  });
}
function edDay(d, i, t) {
  const p = postsOn(d),
    o = optsOn(d),
    past = d < t,
    r = past ? [] : radarOn(d),
    ext = ed.externos().filter((x) => x.data === d);
  const cheio = p.length || o.length || r.length || ext.length;
  return `<div class="day${d === t ? " hoje" : ""}${past ? " foi" : ""}${!cheio && !past && d >= DIARIO ? " vazio" : ""}"><div><b>${WD[i][0].toUpperCase() + WD[i].slice(1)}</b> <span class="muted small">${br(d).slice(0, 5)}${d === t ? ", hoje" : ""}</span></div>${past ? "" : edTema(i)}${p.map(semanaPost).join("")}${ext
    .map((x) =>
      cartaoDaSemana({
        situacao: "Agendado direto no Zernio",
        tom: "gold",
        hora: x.hora,
        titulo: x.trecho || "Sem texto",
        attrs: `data-a="edabrir" data-c="zernio" data-id="${esc(x.zernio_id)}"`,
      }),
    )
    .join("")}${
    !past && o.length
      ? cartaoDaSemana({
          situacao: "Pauta",
          // com uma opção só, o horário dela já vale para o dia
          hora: o.length === 1 ? planoDaPauta(o[0], D.importados).hora : "",
          titulo: o.length === 1 ? o[0].titulo || "Espontânea" : `${o.length} opções de espontânea`,
          attrs: `data-a="opcoes" data-id="${d}"`,
          botao: `<button type="button" class="mini" data-a="opcoes" data-id="${d}">${o.length === 1 ? "Aceitar pauta" : "Escolher a pauta"}</button>`,
        })
      : ""
  }${r.slice(0, 3).map(semanaRadar).join("")}${r.length > 3 ? `<a class="small" href="#radar">mais ${r.length - 3} no Radar</a>` : ""}${!cheio ? `<span class="muted small">${past ? "Sem post" : "Nada ainda"}</span>` : ""}${!past && !p.length && !ext.length ? `<button class="mini" data-a="newday" data-c="${DIACAT[i]}" data-id="${d}">+ Escrever</button>` : ""}</div>`;
}
/** Pauta do Radar vista antes de aceitar: nada é criado até ela confirmar. */
function verPauta(c, id) {
  const x = get(c, id);
  if (!x) return;
  const plano = planoDaPauta(x, D.importados),
    r = rascunhoDaPauta(x, c, CATS),
    planejamento = x.muse_tipo === "planejamento";
  open(
    `<h2>${esc(x.titulo)}</h2><ol class="passos" aria-label="Etapas do post">${PASSOS.map((p, n) => `<li class="${n ? "" : "now"}">${p}</li>`).join("")}</ol><p class="resumo">${planejamento ? "É planejamento: ainda não há texto pronto. Aceite para começar a escrever." : "Pauta sugerida. Aceite para revisar o texto."}</p><p><span class="tag blue">${esc(r.categoria)}</span> ${plano.dia ? esc(br(plano.dia).slice(0, 5)) : "sem data"}${plano.hora ? " às " + esc(plano.hora) : ""}</p><div class="preview"><div style="white-space:pre-line">${esc(r.linkedin) || "Sem texto."}</div></div><div class="acts dock"><button type="button" class="gold" data-a="aceitar" data-c="${c}" data-id="${esc(id)}">Aceitar pauta</button><button type="button" data-a="edit" data-c="${c}" data-id="${esc(id)}">Editar a pauta</button></div>`,
  );
}
const edTema = (i) => {
  const v = ed.config().semana[i];
  return `<div class="small muted ed-tema">${esc(v.nome)}${v.hora ? ` · hipótese ${esc(v.hora)}` : ""}</div>`;
};
const rows = (a, fn, msg) => (a.length ? `<div class="rows">${a.map(fn).join("")}</div>` : empty(msg));
const evDone = (e) => e.status === "Cancelado" || e.meu_status === "não vou";
const upcoming = () =>
  D.eventos
    .filter((e) => !isChal(e) && e.data_inicio && evEnd(e) >= today() && !evDone(e))
    .sort((a, b) => a.data_inicio.localeCompare(b.data_inicio));
const WIDGETS = {
  semana: ["Semana editorial", "pauta", week],
  meta: ["Meta da semana", "metricas", goal],
  radar: [
    "Radar da semana",
    "radar",
    () =>
      rows(
        radarAll()
          .filter((x) => x.status !== "descartado" && x.tipo !== "repertorio" && !stale(x) && match(x))
          .sort(byNews)
          .slice(0, 5),
        (x) =>
          `<div>${hotTag(x) || `<span class="tag blue">${x._c === "topicos" ? "tech" : esc(x.tipo)}</span>`}<div class="t"><a href="#" data-a="edit" data-c="${x._c}" data-id="${esc(x.id)}">${esc(x.titulo)}</a><div class="small muted">${esc(x.fonte)} ${link(x.url, "fonte")}</div></div></div>`,
        "As pautas do {{pauteiro}} chegam no sábado.",
      ),
  ],
  horarios: ["Melhores horários", "metricas", () => bestList(D.metricas, "impressoes")],
  eventos: [
    "Próximos eventos",
    "eventos",
    () =>
      rows(
        upcoming().filter(match).slice(0, 5),
        (x) =>
          `<div><span class="tag">${br(x.data_inicio).slice(0, 5)}</span><div class="t"><a href="#" data-a="edit" data-c="eventos" data-id="${esc(x.id)}">${esc(x.nome)}</a><div class="small muted">${esc(x.formato)} · ${esc(x.pago)} ${link(x.site, "site")}</div></div></div>`,
        "Sem eventos com data.",
      ),
  ],
  voluntariado: [
    "Voluntariado aberto ou abrindo",
    "oportunidades",
    () =>
      rows(
        D.voluntariado
          .filter((x) => ["aberta", "a abrir"].includes(x.status) && x.meu_status !== "não quero" && match(x))
          .slice(0, 5),
        (x) =>
          `<div><span class="tag ${x.status === "aberta" ? "good" : "warn"}">${esc(x.status)}</span><div class="t"><a href="#" data-a="edit" data-c="voluntariado" data-id="${esc(x.id)}">${esc(x.acao)}</a><div class="small muted">${esc(x.org)} ${link(x.url, "vaga")}</div></div></div>`,
        "O agente de voluntariado preenche aos domingos.",
      ),
  ],
  projetos: [
    "Projetos em movimento",
    "projetos",
    () =>
      rows(
        [...D.projetos]
          .filter((x) => x.status !== "descartado" && match(x))
          .sort((a, b) => String(b.ultimo_commit).localeCompare(String(a.ultimo_commit)))
          .slice(0, 5),
        (x) =>
          `<div><span class="tag">${br(x.ultimo_commit).slice(0, 5)}</span><div class="t"><a href="#" data-a="edit" data-c="projetos" data-id="${esc(x.id)}">${esc(x.repo)}</a><div class="small muted">${fmt(num(x.commits_7d))} commits em 7 dias</div></div></div>`,
        "O agente de projetos preenche aos sábados.",
      ),
  ],
  notas: [
    "Notas fixadas",
    "notas",
    () =>
      rows(
        D.notas.filter((x) => x.fixada === "sim" && match(x)),
        (x) =>
          `<div><div class="t"><a href="#" data-a="edit" data-c="notas" data-id="${esc(x.id)}">${esc(String(x.texto).slice(0, 160))}</a></div></div>`,
        "Fixe uma nota para ela aparecer aqui.",
      ),
  ],
  agentes: [
    "Últimas execuções",
    "agentes",
    () =>
      rows(
        [...D.execucoes].sort((a, b) => String(b.quando).localeCompare(String(a.quando))).slice(0, 6),
        runRow,
        "Nenhum agente registrou execução ainda.",
      ),
  ],
};
const runRow = (x) => {
  const [c, l] = RS[x.status] || ["warn", esc(x.status)];
  return `<div><span class="tag ${c}">${l}</span><div class="t"><b>${esc(quem(x.agente))}</b> <span class="small muted">${br(x.quando)}</span><div class="small muted">${esc(x.resumo)}</div></div></div>`;
};
function layout() {
  const c = get("config", "painel") || {},
    def = Object.keys(WIDGETS);
  const order = [...(c.ordem || []).filter((k) => WIDGETS[k]), ...def.filter((k) => !(c.ordem || []).includes(k))];
  return { ordem: order, ocultos: c.ocultos || [], cheios: c.cheios || ["semana"] };
}
const saveLayout = (l) => save("config", "painel", l);

/* ---------- páginas ---------- */
const CFG = [
  ["ultimo_episodio", "Último episódio da série que já foi ao ar (número)", "3"],
  [
    "fontes",
    "Sites que o agente de tópicos pode usar (um por linha)",
    [
      "techcrunch.com",
      "theverge.com",
      "arstechnica.com",
      "wired.com",
      "technologyreview.com",
      "infoq.com",
      "thenewstack.io",
      "github.blog",
      "stackoverflow.blog",
      "bleepingcomputer.com",
      "laravel-news.com",
      "php.net",
      "blog.vuejs.org",
      "tecnoblog.net",
      "canaltech.com.br",
    ].join("\n"),
  ],
  [
    "interesses",
    "Meus interesses (pesam na relevância)",
    "PHP, Laravel, Vue.js, IA no dia a dia do dev, carreira e vagas remotas, dados e Python",
  ],
  [
    "tom",
    "Tom dos posts",
    "Português do Brasil, solto e bem-humorado, conversado, sem cara de IA. Abertura em série (Episódio N: ...). Palavras-chave em negrito Unicode no LinkedIn.",
  ],
  [
    "voluntariado",
    "O que procurar em voluntariado",
    "Trabalho voluntário em tecnologia, remoto ou em {{cidades}}: ensino de programação, apoio a ONGs, comunidades de mulheres em tech, organização de eventos",
  ],
  ["ignorar_repos", "Repositórios a ignorar (um por linha)", ""],
];
function moonInfo() {
  const P = 29.530588853,
    age = ((((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % P) + P) % P,
    f = age / P;
  return {
    f,
    name: [
      "lua nova",
      "lua crescente",
      "quarto crescente",
      "gibosa crescente",
      "lua cheia",
      "gibosa minguante",
      "quarto minguante",
      "lua minguante",
    ][Math.round(f * 8) % 8],
  };
}
function moonSVG(cx, cy, r) {
  const { f } = moonInfo(),
    k = Math.cos(2 * Math.PI * f),
    wax = f < 0.5;
  const outer = wax ? 1 : 0,
    inner = k > 0 === wax ? 0 : 1;
  return `<g class="moon"><circle cx="${cx}" cy="${cy}" r="${r * 1.8}" fill="#ffd66b" opacity=".09"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#1c3b57"/><path d="M${cx},${cy - r}A${r},${r} 0 0 ${outer} ${cx},${cy + r}A${Math.abs(k) * r},${r} 0 0 ${inner} ${cx},${cy - r}Z" fill="#fff1c4"/></g>`;
}
const ehNoite = () => {
  const h = new Date().getHours();
  return h < 6 || h >= 18;
};
let turno = ehNoite();
setInterval(() => {
  if (ehNoite() !== turno) {
    turno = ehNoite();
    if (tab === "visao") render();
  }
}, 30000);
function hero() {
  const h = new Date().getHours(),
    noite = ehNoite(),
    g = noite ? "Boa noite" : "Bom dia",
    ok = D.rascunhos.filter((x) => ["agendado", "aprovado"].includes(x.status));
  const next = ok
      .filter((x) => x.agendar_data && !passed(x))
      .sort((a, b) => (a.agendar_data + a.agendar_hora).localeCompare(b.agendar_data + b.agendar_hora))[0],
    n = todos().now.length,
    t = today();
  return `<section class="hero ${noite ? "noite" : "dia"}"><img class="cena" src="${ARTE[noite ? "cenaD" : "cenaL"]}" alt="Rodolfo, o gato laranja, ${noite ? "dormindo" : "se espreguiçando"} na mesa de trabalho"><div class="txt"><h1>${g}, <em>{{dono}}</em></h1><p>${n ? `Hoje, ${WD[dow(t)]}, ${n === 1 ? "tem 1 coisa esperando" : "tem " + n + " coisas esperando"} você.` : `Hoje é ${WD[dow(t)]} e está tudo em dia.`}</p><p>${next ? `Próximo post: <b>${esc(next.titulo)}</b>, ${esc(whenTxt(next))}${next.status === "aprovado" ? " (ainda falta agendar no LinkedIn)" : ""}.` : "Nenhum post com horário marcado ainda."}</p></div></section>`;
}
const ed = editorial({
  SUB,
  D,
  F: () => F,
  aberto: {},
  esc,
  br,
  fmt,
  pct,
  get,
  save,
  open,
  empty: (m) => empty(m),
  dlg,
  toast,
  render: () => render(),
  today,
  newId,
  isOpt,
  match,
  CATS,
  edit,
  ir5k: () => {
    mtab = "5k";
    location.hash = "metricas";
    render();
  },
});
const imp = importacao({
  ref: (caminho) => db?.doc(caminho),
  D,
  esc,
  br,
  get,
  save,
  ask,
  toast,
  render: () => render(),
  today,
});
const est = estrategia({
  D,
  esc,
  br,
  fmt,
  get,
  save,
  open,
  ask,
  dlg,
  toast,
  render: () => render(),
  newId,
  download,
  historicos: () => historicos(),
});
const PAGES = {
  visao: [
    "Hoje",
    () => {
      const l = layout(),
        vis = l.ordem.filter((k) => !l.ocultos.includes(k));
      return (
        hero() +
        agendaNews() +
        todayAgenda() +
        todayBlock() +
        head(
          "Seu painel",
          `${editing ? l.ocultos.map((k) => `<button class="mini" data-a="show" data-id="${k}">+ ${WIDGETS[k]?.[0]}</button>`).join("") : ""}<button data-a="layout">${editing ? "Concluir" : "Organizar painel"}</button>`,
        ) +
        (D.metricas.length ? kpis(30) : "") +
        `<div class="widgets ${editing ? "editing" : ""}">${vis
          .map((k) => {
            const [t, p, f] = WIDGETS[k];
            return `<section class="card w ${l.cheios.includes(k) ? "full" : ""}" data-w="${k}" draggable="${editing}"><div class="bar"><h2>${t}</h2><span class="tools">${[
              ["up", "↑", "Subir"],
              ["down", "↓", "Descer"],
              ["wide", "⇔", "Largura"],
              ["hide", "✕", "Ocultar"],
            ]
              .map(
                ([a, s, n]) => `<button class="mini" data-a="${a}" data-id="${k}" aria-label="${n}" title="${n}">${s}</button>`,
              )
              .join("")}</span><a class="small" href="#${p}">ver tudo</a></div>${f()}</section>`;
          })
          .join("")}</div>`
      );
    },
  ],
  agenda: ["Agenda", agendaPage],
  pauta: [
    "Pauta",
    () => {
      const a = D.rascunhos
          .filter(match)
          .filter((x) => !F.categoria || x.categoria === F.categoria)
          .filter((x) => F.categoria === ESP || !isOpt(x)),
        lanes = F.desc ? [...STATUS, "descartado"] : STATUS;
      const help = {
        rascunho: "Edite e aprove",
        aprovado: "Escolha o horário",
        agendado: "Na fila pra publicar",
        publicado: "Registre as métricas",
        descartado: "Recupere se quiser",
      };
      const quick = {
        rascunho: "Editar e aprovar",
        aprovado: "Agendar",
        agendado: "Ver",
        publicado: "Ver e medir",
        descartado: "Ver",
      };
      const views = `<div class="seg ed-vistas" role="group" aria-label="Como ver a pauta">${[
        ["data", "Calendário"],
        ["quadro", "Quadro"],
        ["ano", "Ano"],
        ["producao", "Produção"],
        ["exp", "Experimentos"],
      ]
        .map(([k, l]) => `<button type="button" data-a="vista" data-id="${k}" aria-pressed="${pview === k}">${l}</button>`)
        .join("")}</div>`;
      return (
        head(
          "Pauta",
          views +
            (["data", "quadro"].includes(pview) ? sel("categoria", "Categoria", CATS) : "") +
            (pview === "quadro" ? `<button data-a="desc">${F.desc ? "Esconder" : "Ver"} descartados</button>` : "") +
            `<button class="gold" data-a="add" data-c="rascunhos">+ Novo post</button>`,
        ) +
        (["data", "quadro"].includes(pview)
          ? `<div class="card" style="margin-bottom:14px"><h2>Semana editorial</h2>${week()}</div>`
          : "") +
        (pview === "data"
          ? postCal(a)
          : pview === "ano"
            ? ed.anual()
            : pview === "producao"
              ? ed.producao()
              : pview === "exp"
                ? ed.experimentos()
                : `<div class="board" style="--n:${lanes.length}">${lanes
                    .map((s) => {
                      const c = a
                        .filter((x) => x.status === s)
                        .sort((x, y) =>
                          String(x.agendar_data || x.dia_sugerido || "9").localeCompare(
                            String(y.agendar_data || y.dia_sugerido || "9"),
                          ),
                        );
                      return `<div class="lane" data-lane="${s}"><div><h2>${s[0].toUpperCase() + s.slice(1)} <span class="muted">${c.length}</span></h2><div class="small muted">${help[s]}</div></div>${c.map((x) => `<article class="card item" draggable="true" data-drag="${esc(x.id)}"><div><span class="tag blue">${esc(x.categoria)}</span>${x.episodio ? `<span class="tag">ep. ${esc(x.episodio)}</span>` : ""}${chTags(x)}${x.agendar_data ? `<span class="tag gold">${esc(whenTxt(x))}</span>` : x.dia_sugerido ? `<span class="tag">${br(x.dia_sugerido).slice(0, 5)}</span>` : ""}</div><h3>${esc(x.titulo)}</h3><div class="small muted">${esc(String(x.linkedin || "").slice(0, 110))}…</div><div class="acts">${act("edit", "rascunhos", x.id, quick[s], s === "rascunho" || s === "aprovado" ? "primary" : "")}</div></article>`).join("") || empty("Nada aqui")}</div>`;
                    })
                    .join("")}</div>`)
      );
    },
  ],
  radar: ["Radar", radarPage],
  projetos: ["Projetos", projetosPage],
  vagas: ["Vagas", vagasPage],
  comedia: ["Comédia", comediaPage],
  metricas: [
    "Métricas",
    () => {
      const abas = `<div class="seg rtabs" role="group" aria-label="Subseções de métricas">${[
        ["posts", "Posts"],
        ["5k", "Projeto 5K"],
        ["hist", "Comparar"],
      ]
        .map(([k, n]) => `<button type="button" data-a="mtab" data-id="${k}" aria-pressed="${mtab === k}">${n}</button>`)
        .join("")}</div>`;
      if (mtab === "5k") return head("Métricas do LinkedIn", zBotao()) + abas + zLine() + est.tela(projeto5k);
      if (mtab === "hist") return head("Métricas do LinkedIn", zBotao()) + abas + zLine() + comparacao();
      const days = F.dias == null ? 90 : num(F.dias),
        key = F.met || "impressoes",
        from = days ? addDays(today(), 1 - days) : "0000";
      const a = D.metricas.filter(
        (m) =>
          m.data >= from &&
          match(m) &&
          mod(m) &&
          (!F.categoria || m.categoria === F.categoria) &&
          (!F.formato || m.formato === F.formato),
      );
      const so = F.sort || "data";
      const tv = (m) =>
        so === "data" ? m.data + m.hora : so === "taxa" ? (num(m.impressoes) ? inter(m) / num(m.impressoes) : 0) : METS[so][1](m);
      const ins = [...D.insights].sort((x, y) => String(y.semana).localeCompare(String(x.semana)))[0];
      return (
        head(
          "Métricas do LinkedIn",
          `${zBotao()}<button data-a="zurl">Importar post pela URL</button><button data-a="add" data-c="metricas">+ Registrar à mão</button><button data-a="import">Importar CSV</button><button data-a="export">Exportar CSV</button>`,
        ) +
        abas +
        zLine() +
        `<div class="head"><select data-f="dias" aria-label="Período">${[
          [7, "7 dias"],
          [30, "30 dias"],
          [90, "90 dias"],
          [365, "1 ano"],
          [0, "Tudo"],
        ]
          .map(([v, l]) => `<option value="${v}"${v === days ? " selected" : ""}>${l}</option>`)
          .join("")}</select><select data-f="met" aria-label="Métrica dos gráficos">${Object.entries(METS)
          .map(([k, v]) => `<option value="${k}"${k === key ? " selected" : ""}>Gráficos: ${v[0]}</option>`)
          .join(
            "",
          )}</select>${sel("modal", "Modalidade", ["editorial", "espontânea"])}${sel("categoria", "Categoria", [...CATS, "outro"])}${sel("formato", "Formato", uniq(D.metricas, "formato"))}</div>` +
        pendingCard() +
        spWarn() +
        `<div class="card" style="margin-bottom:12px"><h2>Meta e seguidores</h2>${goal()}</div>` +
        kpis(days) +
        `<div class="small muted" style="margin:-4px 0 12px">Os cartões usam só o período. Gráficos e tabela usam também categoria, formato e busca. Engajamento = (reações + comentários + compartilhamentos + salvamentos + envios) ÷ impressões.</div><div class="card" style="margin-bottom:12px"><h2>${METS[key][0]} por post</h2>${timeline(a, key)}</div><div class="cols"><div class="card"><h2>Mapa de horários (média por post)</h2>${heat(a, key)}</div><div class="card"><h2>Melhores horários</h2>${bestList(a, key)}</div><div class="card"><h2>Média por categoria</h2>${bars(a, "categoria", key)}</div><div class="card"><h2>Média por modalidade</h2>${bars(
          a.map((m) => ({ ...m, _mod: isEsp(m) ? "espontânea" : "editorial" })),
          "_mod",
          key,
        )}</div><div class="card"><h2>Média por subtipo (espontâneas)</h2>${bars(a.filter(isEsp), "subtipo", key)}</div><div class="card"><h2>Mesma idade: impressões em 24h, 48h e 72h</h2>${ages(a)}</div><div class="card"><h2>Média por formato</h2>${bars(a, "formato", key)}</div></div>
  <div class="card" style="margin-top:12px"><div class="head"><h2>Leitura da semana</h2><span class="sp"></span>${ai ? '<button class="mini" id="analisar" data-a="analyze">Analisar com Claude</button>' : ""}</div>${ins ? `<p style="white-space:pre-line;margin:0">${esc(ins.texto)}</p><div class="small muted">${br(ins.semana)}</div>` : empty("A leitura aparece depois que houver métricas registradas.")}</div>
  <div class="card scroll" style="margin-top:12px"><h2>Todos os posts</h2>${
    a.length
      ? `<table><thead><tr>${[
          ["data", "Quando"],
          [0, "Post"],
          ["impressoes", "Impressões"],
          ["alcance", "Alcance"],
          ["seguidores_novos", "Seguidores"],
          ["interacoes", "Interações"],
          ["taxa", "Engaj."],
        ]
          .map(
            ([k, l], i) =>
              `<th class="${i > 1 ? "n" : ""}">${k ? `<button data-a="sort" data-id="${k}">${l}${so === k ? " ↓" : ""}</button>` : l}</th>`,
          )
          .join("")}<th></th></tr></thead><tbody>${[...a]
          .sort((x, y) => {
            const p = tv(x),
              r = tv(y);
            return p < r ? 1 : p > r ? -1 : 0;
          })
          .map(
            (m) =>
              `<tr><td>${br(m.data)} ${esc(m.hora)}</td><td>${esc(m.titulo)} <span class="tag">${esc(m.categoria)}${m.subtipo ? " · " + esc(m.subtipo) : ""}</span>${m.patrocinado === "sim" ? '<span class="tag gold">impulsionado</span>' : ""}${m.fonte === "zernio" ? '<span class="tag blue">Zernio</span>' : ""}${m.zernio_suspeito || m.zernio_conferir ? '<span class="tag warn">conferir</span>' : ""} ${link(m.url, "abrir")}</td><td class="n">${fmt(num(m.impressoes))}</td><td class="n">${fmt(num(m.alcance))}</td><td class="n">${fmt(num(m.seguidores_novos))}</td><td class="n">${fmt(inter(m))}</td><td class="n">${num(m.impressoes) ? pct(inter(m) / num(m.impressoes)) : "—"}</td><td>${act("edit", "metricas", m.id, "Editar")}</td></tr>`,
          )
          .join("")}</tbody></table>`
      : empty("Nenhum post no filtro. Clique em “Atualizar do Zernio”.")
  }</div>`
      );
    },
  ],
  oportunidades: ["Oportunidades", oportPage],
  resumo: ["Resumo da semana", resumoPage],
  eventos: ["Eventos tech", eventosPage],
  agentes: ["Agentes", agentesPage],
};
const zBotao = () =>
  `<button class="primary" data-a="zsync"${ZS.busy ? " disabled" : ""}>${ZS.busy ? "Atualizando…" : "Atualizar do Zernio"}</button>`;
let mtab = "posts",
  semeando = false;
const historicos = () => new Map(D.historico.filter((h) => h.versao).map((h) => [h.id, h]));
function comparacao() {
  return telaHistorico({
    linhas: D.metricas,
    historicos: historicos(),
    F,
    coleta: get("config", "coleta_historico"),
    ocupado: ZS.busy,
    agora: new Date(),
    sel,
    uniq,
    esc,
    br,
    fmt,
    pct,
    link,
    vazio: empty,
  });
}
function projeto5k() {
  const salvo = get("config", "projeto5k");
  // só grava depois de ler a configuração, para nunca sobrescrever metas salvas
  const inicial = !semeando && (!db || loaded.has("config")) && semearProjeto(salvo);
  if (inicial) {
    semeando = true;
    setTimeout(() => save("config", "projeto5k", inicial).finally(() => (semeando = false)));
  }
  const projeto = lerProjeto(salvo);
  return tela5k(painel5k(projeto, D.seguidores, hojeNoFuso(new Date(), projeto.fuso)), {
    esc,
    br,
    fmt,
    pct,
    projeto,
    sintetico: D.seguidores.some((s) => s.sintetico),
  });
}
let cfgDraft = {};
const ALIAS = {
  notas: ["radar", "notas"],
  voluntariado: ["oportunidades", "voluntariado"],
  comunidades: ["oportunidades", "comunidades"],
  extensao: ["oportunidades", "extensao"],
  mentoria: ["oportunidades", "mentoria"],
};
function alias() {
  const a = ALIAS[location.hash.slice(1)];
  if (!a) return;
  if (a[0] === "radar") rtab = a[1];
  else ofr = a[1];
  try {
    history.replaceState(null, "", "#" + a[0]);
  } catch {
    location.hash = a[0];
  }
}
const COUNT = {
  pauta: () => D.rascunhos.filter((x) => x.status === "rascunho" || x.status === "aprovado").length,
  radar: () => {
    const U = usedSet();
    return (
      radarAll().filter((x) => (x.status || "novo") === "novo" && !stale(x) && !(x.url && U.has(nu(x.url)))).length +
      espList().length
    );
  },
  visao: () => todos().now.length,
  vagas: () =>
    vagas().filter(
      (v) => VT.responder[1](v) || (v.status === "avaliar" && v.analisada >= addDays(today(), -3) && vstack(v) === MINHA),
    ).length,
  agentes: () => AGT.filter((a) => agState(a).bad).length,
};
let lastTab = "";
const GRUPOS = [
  ["dia", "Meu dia", ["visao", "agenda", "resumo"]],
  ["trabalho", "Trabalho", ["vagas", "projetos"]],
  ["conteudo", "Conteúdo", ["pauta", "radar", "metricas"]],
  ["comunidade", "Eventos", ["eventos", "comedia", "oportunidades"]],
  ["painel", "Painel", ["agentes"]],
];
const NAV = GRUPOS.map((g) => g[2]),
  MAIN = ["visao", "agenda", "pauta", "vagas"];
const I = {
  resumo:
    '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 3h6v3H9zM8.500 11l1.500 1.500 2.500-2.500M8.500 16.500l1.500 1.500 2.500-2.500M15 11.500h1.500M15 17h1.500"/>',
  oportunidades: '<path d="M12 20s-8-4.6-8-10.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.500C20 15.400 12 20 12 20z"/>',
  vagas:
    '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12.5h18M12 11.5v2"/>',
  comedia: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7"/>',
  visao: '<path d="M12 3v2M5.6 5.6 7 7M3 12h2M19 12h2M17 7l1.4-1.4"/><path d="M7 15a5 5 0 0 1 10 0M3 18h18M6 21h12"/>',
  agenda:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
  pauta: '<path d="M4 20l1-5L16 4a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9 19l-5 1zM14 6l4 4"/>',
  metricas: '<path d="M4 20V11M10 20V5M16 20v-7M22 20H2"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6-6"/>',
  projetos: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  eventos:
    '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM14 6v12"/>',
  voluntariado: '<path d="M12 20s-8-4.6-8-10.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15.4 12 20 12 20z"/>',
  notas: '<path d="M5 3h14v12l-6 6H5zM13 21v-6h6M9 8h6M9 12h3"/>',
  agentes: '<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>',
  menu: '<path d="M11 6l-6 6 6 6M19 6l-6 6 6 6"/>',
  mais: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  comunidades:
    '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 19a6 6 0 0 1 12 0M15.5 14.6A5 5 0 0 1 21 19"/>',
  extensao: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/>',
  mentoria:
    '<path d="M4 5h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M19 9h1a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2v3l-3-3h-4"/>',
};
/* Encaixe para uma tela que só existe em uma das versões do painel. Na demonstração não há nenhuma. */
const EXTRA = plugar({
  $,
  D,
  F,
  esc,
  save,
  open,
  dlg,
  ask,
  toast,
  render,
  arte,
  vagas,
  today,
  addDays,
  icon: (k) => icon(k),
  agenda: () => PX,
  lerAgenda: () => pxLoad(),
  ai: () => ai,
  entrevista,
  proMuricy,
});
if (EXTRA) {
  COLS.push(EXTRA.colecao);
  D[EXTRA.colecao] = [];
  PAGES[EXTRA.id] = [EXTRA.nome, EXTRA.pagina];
  GRUPOS[0][2].splice(1, 0, EXTRA.id);
  MAIN.splice(1, 2, EXTRA.id, "agenda");
  I[EXTRA.id] = EXTRA.icone;
}
const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[k] || ""}</svg>`;
const store = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};
let mini = false,
  shut_ = {};
try {
  mini = localStorage.getItem("menu") === "mini";
  shut_ = JSON.parse(localStorage.getItem("grupos") || "{}") || {};
} catch {}
function setMini(v) {
  mini = v;
  store("menu", v ? "mini" : "cheio");
  render();
}
function more() {
  open(
    `<h2>Mais seções</h2><div class="morelist">${NAV.flat()
      .filter((k) => !MAIN.includes(k))
      .map((k) => `<a href="#${k}" class="${k === tab ? "on" : ""}">${icon(k)}${PAGES[k][0]}</a>`)
      .join("")}</div>`,
  );
  dlg.querySelectorAll(".morelist a").forEach((l) => (l.onclick = () => dlg.close()));
}
function countUp() {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  document.querySelectorAll(".kpi b,.queue b").forEach((el) => {
    const end = el.textContent,
      m = end.match(/^[\d.]+$/);
    if (!m) return;
    const n = +end.replace(/\./g, "");
    let t0;
    const step = (t) => {
      t0 ??= t;
      const p = Math.min(1, (t - t0) / 800);
      el.textContent = p < 1 ? fmt(n * (1 - Math.pow(1 - p, 3))) : end;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
function render() {
  tab = PAGES[location.hash.slice(1)] ? location.hash.slice(1) : "visao";
  const ready = !db || slow || loaded.size === COLS.length,
    item = (k, cls = "") => {
      const n = ready ? COUNT[k]?.() : 0;
      return `<a href="#${k}" class="${k === tab ? "on" : ""} ${cls}" title="${PAGES[k][0]}"${k === tab ? ' aria-current="page"' : ""}>${icon(k)}<span>${PAGES[k][0]}</span>${n ? `<small>${n}</small>` : ""}</a>`;
    };
  $(".shell").classList.toggle("mini", mini);
  const mb = $("#recolher");
  mb.setAttribute("aria-expanded", String(!mini));
  mb.setAttribute("aria-label", mini ? "Expandir o menu" : "Recolher o menu");
  mb.title = mini ? "Expandir o menu" : "Recolher o menu";
  $("#nav").innerHTML = GRUPOS.map(([g, l, ks]) => {
    const closed = !!shut_[g] && !ks.includes(tab);
    return `<div class="grp${closed ? " closed" : ""}"><button type="button" data-a="grupo" data-id="${g}" aria-expanded="${!closed}">${l}<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div>${ks.map((k) => item(k)).join("")}</div></div>`;
  }).join("");
  $("#tabbar").innerHTML =
    MAIN.map((k) => item(k)).join("") +
    `<button type="button" data-a="mais" class="${MAIN.includes(tab) ? "" : "on"}">${icon("mais")}<span>Mais</span></button>`;
  const app = $("#app");
  if (document.activeElement?.closest("#cfg")) return;
  if (!ready) {
    app.innerHTML = '<div class="loading" role="status">' + arte("soneca") + "Acordando o Rodolfo e buscando seus dados…</div>";
    return;
  }
  const adi = $("#adiantar");
  if (adi) F.adiantar = adi.open || undefined;
  if (q) {
    const hits = Object.keys(S).flatMap((c) => (c === "vagas" ? vagas() : D[c]).filter(match).map((x) => [c, x]));
    app.innerHTML =
      head(`Busca (${hits.length})`) +
      (hits.length
        ? `<div class="card"><div class="rows">${hits
            .slice(0, 80)
            .map(
              ([c, x]) =>
                `<div><span class="tag blue">${S[c].nome}</span><div class="t"><a href="#" data-a="edit" data-c="${c}" data-id="${esc(x.id)}">${esc(x.titulo || x.nome || x.acao || x.repo || (x.cargo ? x.cargo + ", " + (x.empresa || "") : "") || String(x.texto || "").slice(0, 120))}</a></div></div>`,
            )
            .join("")}</div></div>`
        : empty("Nada encontrado."));
    return;
  }
  if (EXTRA?.id === tab && lastTab === tab && EXTRA.ocupada()) return;
  if (tab === "visao" || tab === "resumo") pxLoad();
  if (tab === "agenda" || tab === "visao") {
    const w = tab === "agenda" ? calWeek || curWeek() : curWeek();
    watchWeek(w);
    watch2(w);
  }
  const ivt = $("#ivt"),
    ivd = ivt ? { v: ivt.value, f: document.activeElement === ivt, a: ivt.selectionStart, b: ivt.selectionEnd } : null,
    ivs = $("#ivmsgs"),
    ivy = ivs ? (ivs.scrollHeight - ivs.scrollTop - ivs.clientHeight < 40 ? -1 : ivs.scrollTop) : -1;
  const seg = $("#seg"),
    typed = seg && seg.value !== "" ? { v: seg.value, f: document.activeElement === seg } : null;
  app.innerHTML = PAGES[tab][1]();
  if (typed && $("#seg")) {
    $("#seg").value = typed.v;
    if (typed.f) $("#seg").focus();
  }
  if (ivd && $("#ivt") && !IV.sent) {
    const t = $("#ivt");
    t.value = ivd.v;
    if (ivd.f && !t.disabled) {
      t.focus({ preventScroll: true });
      t.setSelectionRange(ivd.a, ivd.b);
    }
  }
  IV.sent = false;
  if ($("#ivmsgs")) $("#ivmsgs").scrollTop = ivy < 0 ? 1e9 : ivy;
  const first = lastTab !== tab && (!db || loaded.size === COLS.length);
  document.querySelectorAll(".rtabs").forEach((b) => {
    const o = b.querySelector("[aria-pressed=true]");
    if (o) b.scrollLeft = o.offsetLeft - b.offsetLeft - 24;
  });
  if (first) {
    lastTab = tab;
    app.classList.remove("enter");
    void app.offsetWidth;
    app.classList.add("enter");
    clearTimeout(render.t);
    render.t = setTimeout(() => app.classList.remove("enter"), 1400);
    countUp();
  }
}
/* ---------- Zernio: métricas e agendamento ---------- */
const ZCONTA = CONFIG.zernioConta;
const ZOK = POR_CALL_TOOL;
const ABA = newId();
const ZLEITURA = ["posts_get_post", LEITURA_DE_AGENDADOS, "accounts_get_account_health", ...LEITURAS_DE_SERIE];
const ZS = { busy: false, err: "", msg: "", auto: false };
const zRaw = (p) => {
  while (p && typeof p === "object" && !Array.isArray(p) && Object.keys(p).length === 1 && "result" in p) p = p.result;
  return p;
};
function zJson(p) {
  p = zRaw(p);
  if (typeof p === "string") {
    try {
      p = zRaw(JSON.parse(p));
    } catch {
      throw { code: "formato", message: p };
    }
  }
  if (!p || typeof p !== "object" || p.error)
    throw { code: "formato", message: String(p?.error?.message || p?.error || "resposta vazia") };
  return p;
}
async function zCall(tool, args) {
  if (!mcp) throw { code: "capability_disabled" };
  return (await mcp.callTool("Zernio", tool, args, { cache: false })).payload;
}
async function zRun(name, args) {
  if (!ZOK.includes(name)) throw { code: "bad_request" };
  const chamada = zCall("call_tool", { name, arguments: args });
  // prazo só em leitura: uma escrita sem resposta pode ter acontecido
  return zJson(await (ZLEITURA.includes(name) ? comPrazo(chamada) : chamada));
}
const zUnsure = (e) => ["server_unavailable", "upstream_error", "cancelled", "formato"].includes(e?.code) || !e?.code;
const zErr = (e) =>
  ehTrocaDeVersao(String(e?.message || ""))
    ? "O Zernio mudou as ferramentas da API. O painel precisa ser migrado para a versão nova."
    : {
        needs_reauth: "Reconecte o Zernio nas configurações do Claude, em Conectores.",
        server_not_connected: "Conecte o Zernio nas configurações do Claude, em Conectores.",
        selection_required: "Há mais de um conector Zernio. Escolha qual usar quando o Claude perguntar.",
        approval_required: "Falta autorizar o painel a usar o Zernio. Clique de novo e aceite.",
        consent_required: "Falta autorizar o painel a usar o Zernio. Clique de novo e aceite.",
        not_in_manifest: "O Zernio não está liberado pra este painel.",
        blocked_by_policy: "Sua conta bloqueia essa ação do Zernio.",
        capability_disabled: "O Zernio não está disponível nesta visualização. Abra o painel logada no Claude.",
        not_granted: "O Zernio não está disponível nesta visualização.",
        server_unavailable: "O Zernio não respondeu.",
        upstream_error: "Resposta incerta do Zernio.",
        cancelled: "Ação cancelada.",
      }[e?.code] || "O Zernio respondeu: " + String(e?.message || e?.code || "erro").slice(0, 180);
const spFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
const sp = (v) => {
  const d = new Date(v);
  return isNaN(d) ? ["", ""] : spFmt.format(d).split(" ");
};
const zIds = digitos;
const zPlat = (p) => (p?.platforms || []).find((x) => x.platform === "linkedin") || {};
const zComment = (p) => zPlat(p).platformSpecificData?.firstComment || "";
const zFmtOf = (t) => ({ text: "texto", image: "imagem", video: "vídeo", document: "documento", carousel: "carrossel" })[t];
const nap = () => new Promise((s) => setTimeout(s, 120));

async function zPosts() {
  return coletarPaginas(async (page) =>
    zJson(
      await comPrazo(
        zCall("analytics_get_analytics", {
          platform: "linkedin",
          view: "full",
          limit: POR_PAGINA,
          page,
          from_date: addDays(today(), -365),
        }),
      ),
    ),
  );
}
const zDia = (p) => sp(p.publishedAt || p.scheduledFor);
async function zApply(posts, listaCompleta) {
  let novos = 0,
    mudou = 0,
    falhou = 0,
    semNumeros = 0,
    semId = 0;
  const conferir = [],
    retidos = new Set();
  const meus = posts
    .filter((p) => {
      const conta = zPlat(p).accountId;
      return p.status === "published" && (!conta || String(conta?._id || conta) === ZCONTA);
    })
    .map((p) => {
      const [dia, hora] = zDia(p);
      return { p, pl: zPlat(p), id: identidade(p, zPlat(p)), dia, hora };
    });
  const planos = planejar(meus, D.metricas, D.rascunhos, listaCompleta);
  for (const [i, { p, pl, id, dia, hora }] of meus.entries()) {
    const { chave, m: atual, r, conflito } = planos[i];
    if (!chave) {
      semId++;
      continue;
    }
    if (conflito) {
      for (const x of rascunhosDoPost(id, D.rascunhos)) retidos.add(x.id);
      conferir.push(`${br(dia).slice(0, 5)}: ${conflito}`);
      continue;
    }
    const a = p.analytics || pl.analytics || {};
    if (r && r.zernio_id === (id.zernio || id.externo) && r.status === "agendado") {
      if (
        !(await save("rascunhos", r.id, {
          ...r,
          status: "publicado",
          publicado_em: dia,
          url_publicado: r.url_publicado || id.url,
          linkedin_agendado: "",
          zernio_status: "published",
        }))
      )
        falhou++;
      await nap();
    }
    const medido = foiMedido(a, pl.syncStatus);
    if (!atual && !medido) {
      semNumeros++;
      continue;
    }
    const { linha: o, antes, mudou: alterou, suspeitos } = aplicarMedidas(atual || {}, a, pl.syncStatus);
    const repete = possivelRepeticao(dia, D.metricas, planos) ? "pode repetir outra linha do mesmo dia" : "";
    if (suspeitos.length) conferir.push(`${br(dia).slice(0, 5)}: número suspeito do Zernio`);
    else if (repete) conferir.push(`${br(dia).slice(0, 5)}: ${repete}`);
    let diff = alterou || repete !== (atual?.zernio_conferir || "");
    if (atual && !atual.zernio_id && id.externo) {
      if (Object.keys(antes).length && !atual.manual) o.manual = { ...antes, medido_em: atual.medido_em || "" };
      diff = true;
    }
    if (atual && !diff) continue;
    const text = String(r?.titulo || p.content || "")
      .split("\n")[0]
      .trim();
    if (!atual)
      Object.assign(o, {
        titulo: text.slice(0, 70) || "Post de " + br(dia).slice(0, 5),
        categoria: r?.categoria || "outro",
        subtipo: r?.subtipo || "",
        formato: zFmtOf(p.mediaType) || "texto",
        data: dia,
        hora,
        envios: "",
        nota: "",
        criado: today(),
      });
    if (repete || o.zernio_conferir) o.zernio_conferir = repete;
    Object.assign(o, {
      ...(id.externo ? { zernio_id: id.externo } : {}),
      ...(id.zernio ? { zernio_post_id: id.zernio } : {}),
      ...(id.urn ? { urn: id.urn } : {}),
      fonte: "zernio",
      url: o.url || id.url,
      medido_em: medido ? sp(a.lastUpdated || Date.now())[0] : o.medido_em || "",
    });
    if (r && !o.rascunho_id) o.rascunho_id = r.id;
    if (await save("metricas", atual ? atual.id : chave, o)) {
      atual ? mudou++ : novos++;
    } else falhou++;
    await nap();
  }
  return { novos, mudou, falhou, semNumeros, semId, conferir, retidos };
}
async function zFollowers(accounts) {
  let now = accounts.find((x) => x._id === ZCONTA),
    hist = [],
    erro = "",
    falhou = 0;
  try {
    const r = zJson(await comPrazo(zCall("accounts_get_follower_stats", { account_ids: ZCONTA })));
    hist = r.stats?.[ZCONTA] || [];
    now = now || r.accounts?.find((x) => x._id === ZCONTA);
  } catch (e) {
    erro = zErr(e);
  }
  const { gravar, lidos } = seguidoresParaGravar(
    hist,
    now,
    (d) => get("seguidores", d),
    (t) => sp(t)[0],
    today(),
  );
  for (const x of gravar) {
    if (!(await save("seguidores", x.data, x))) falhou++;
    await nap();
  }
  if (!erro && !lidos) erro = "o Zernio não trouxe o total de seguidores";
  if (!erro && falhou) erro = "não consegui salvar o total de seguidores";
  return erro;
}
/** Validade da conexão do LinkedIn. Se a consulta falhar, fica o que já se sabia. */
async function zHealth() {
  try {
    return lerSaude(await zRun("accounts_get_account_health", { account_id: ZCONTA }), new Date());
  } catch {
    return null;
  }
}
const zConexao = () => {
  const s = get("config", "zernio_saude")?.conexao;
  return { ...estadoConexao(s, new Date()), fim: s?.expira ? br(sp(s.expira)[0]).slice(0, 5) : "" };
};
function zAviso() {
  const c = zConexao();
  if (c.estado === "expirada")
    return "A conexão do LinkedIn no Zernio expirou. Reconecte no painel do Zernio: até lá os números podem parar e o agendamento pode falhar.";
  if (c.estado === "expirando")
    return `A conexão do LinkedIn no Zernio expira em ${c.fim}. Reconecte no painel do Zernio antes disso.`;
  return "";
}
function zAvisoSeguidores() {
  const erro = get("config", "zernio_saude")?.seguidores,
    ultimo = D.seguidores
      .map((x) => x.data)
      .sort()
      .at(-1);
  if (!erro) return "";
  return ultimo
    ? `Não atualizei os seguidores. O último dado é de ${br(ultimo).slice(0, 5)}.`
    : "Não consegui ler os seguidores no Zernio.";
}
/** Uma linha por falha por dia no registro de execuções, sem endereços. */
function zLog(msg) {
  const resumo = String(msg)
    .replace(/https?:\S+/g, "")
    .slice(0, 300);
  if (!D.execucoes.some((x) => x.agente === "Zernio" && x.quando === today() && x.resumo === resumo))
    logRun("zernio", "Zernio", "erro", resumo);
}
async function zChecks(listed, retidos) {
  let falhas = 0;
  for (const r of D.rascunhos.filter(
    (r) => r.zernio_id && r.status === "agendado" && passed(r) && !listed.has(r.zernio_id) && !retidos.has(r.id),
  )) {
    try {
      const p = (await zRun("posts_get_post", { post_id: r.zernio_id })).post;
      if (!p) continue;
      if (p.status === "published") {
        const [day] = sp(zPlat(p).publishedAt || p.publishedAt || p.scheduledFor);
        await save("rascunhos", r.id, {
          ...r,
          status: "publicado",
          publicado_em: day,
          url_publicado: r.url_publicado || zPlat(p).platformPostUrl || "",
          zernio_status: p.status,
        });
      } else if (p.status !== r.zernio_status) await save("rascunhos", r.id, { ...r, zernio_status: p.status });
      await nap();
    } catch {
      falhas++;
    }
  }
  return falhas;
}
/** Uma série por post, pela operação da v2; se ela sumir, a leitura equivalente da v1. Só leitura. */
async function zSerie(pub, cursor) {
  const datas = { from_date: pub.data, to_date: somarDias(pub.data, DIAS_DE_SERIE) };
  try {
    return await zRun("metrics_get_post_metrics", {
      post_id: pub.zernio_id,
      granularity: "day",
      limit: 100,
      ...datas,
      ...(cursor ? { cursor } : {}),
    });
  } catch (e) {
    if (!ehTrocaDeVersao(String(e?.message || ""))) throw e;
    return zRun("analytics_get_post_timeline", { post_id: pub.zernio_id, ...datas });
  }
}
const SEM_TRAVA = "a trava do banco não está disponível: nenhum histórico foi gravado";
const gravarHistorico = (pub, serie, agora) =>
  gravarComTrava(db.doc("historico/" + pub.id), ABA, (atual) => fundirHistorico(atual, pub, serie, agora));

/** Lê e grava o histórico de uma fila de posts, contando cada desfecho. Sem trava, não consulta nem grava. */
async function zColetar(fila, agora, falhas) {
  const r = { gravados: 0, sem_mudanca: 0, disputas: 0, falhou: 0, restantes: 0, bloqueio: "" };
  for (const [i, pub] of fila.entries()) {
    try {
      let desfecho = "trava_indisponivel";
      if (temTrava(db.doc("historico/" + pub.id)))
        desfecho = await gravarHistorico(pub, await coletarSerie((c) => zSerie(pub, c)), agora);
      if (desfecho === "trava_indisponivel") {
        r.bloqueio = SEM_TRAVA;
        r.restantes += fila.length - i;
        zLog("Histórico bloqueado: " + SEM_TRAVA);
        break;
      }
      if (desfecho === "gravado") r.gravados++;
      else if (desfecho === "disputa") {
        r.disputas++;
        zLog("Outra aba está gravando um histórico: ficou para a próxima sincronização.");
        continue;
      } else r.sem_mudanca++;
      delete falhas[pub.id];
    } catch (e) {
      r.falhou++;
      const erro = String(e?.message || e?.code || "erro").slice(0, 160);
      falhas[pub.id] = { n: (falhas[pub.id]?.n || 0) + 1, em: agora.toISOString(), erro };
      zLog(`Histórico de um post falhou: ${erro}`);
      // limite de chamadas ou conexão: insistir agora só piora
      if (e?.code === "rate_limited" || /rate.?limit|429/i.test(erro) || e?.code === "needs_reauth") {
        r.restantes += fila.length - i - 1;
        break;
      }
    }
  }
  return r;
}
const falhasDeHistorico = () => ({ ...(get("config", "coleta_historico")?.falhas || {}) });
async function zHistorico() {
  const agora = new Date(),
    falhas = falhasDeHistorico();
  const fila = elegiveis(D.metricas.map(comoPublicacao), historicos(), agora, MAX_POR_SINCRONIA, falhas);
  const r = await zColetar(fila.agora, agora, falhas);
  r.restantes += fila.restantes;
  await save("config", "coleta_historico", { quando: agora.toISOString(), ...r, falhas });
  return r;
}
/** Reconsulta pedida à mão: um post, uma consulta, mesmo depois do prazo da coleta automática. */
async function zReconsultar(id) {
  const linha = D.metricas.find((m) => m.id === id);
  if (!linha?.zernio_id) return toast("Este post não tem identificador do Zernio.");
  if (!mcp || !db) return toast(zErr({ code: "capability_disabled" }));
  if (ZS.busy) return toast("Espere a coleta em andamento terminar.");
  ZS.busy = true;
  render();
  try {
    const falhas = falhasDeHistorico();
    const r = await zColetar([comoPublicacao(linha)], new Date(), falhas);
    const anterior = get("config", "coleta_historico") || {};
    await save("config", "coleta_historico", { ...anterior, falhas, bloqueio: r.bloqueio });
    toast(
      r.bloqueio
        ? "Histórico bloqueado: " + r.bloqueio
        : r.falhou
          ? "A consulta falhou: " + falhas[id].erro
          : r.disputas
            ? "Outra aba está gravando este histórico. Tente de novo em instantes."
            : r.gravados
              ? "Histórico atualizado."
              : "Nada novo para guardar.",
    );
  } finally {
    ZS.busy = false;
    render();
  }
}
/** Só leitura: o que está agendado no Zernio, para o calendário mostrar o que foi feito fora do painel. */
async function zAgendados() {
  const antes = get("config", "zernio_agendados") || {};
  try {
    const { posts, cortado } = await coletarPaginas((page) =>
      zRun(LEITURA_DE_AGENDADOS, { status: "scheduled", limit: 50, page }),
    );
    await save("config", "zernio_agendados", {
      quando: new Date().toISOString(),
      itens: lerAgendados(posts, sp),
      erro: cortado ? "a lista veio cortada." : "",
    });
  } catch (e) {
    const erro = zErr(e);
    zLog("Agendados não conferidos: " + erro);
    await save("config", "zernio_agendados", { ...antes, erro });
  }
}
async function zSync(manual) {
  if (ZS.busy) return;
  if (!mcp || !db || loaded.size < COLS.length) {
    if (manual) toast(mcp ? "Espere o painel terminar de carregar." : zErr({ code: "capability_disabled" }));
    return;
  }
  ZS.busy = true;
  ZS.err = "";
  render();
  const antes = get("config", "zernio_saude") || {};
  const saude = { ...antes };
  let leuSeguidores = false;
  const conexao = await zHealth();
  if (conexao) saude.conexao = conexao;
  try {
    const { posts, contas, cortado } = await zPosts();
    const r = await zApply(posts, !cortado);
    saude.seguidores = await zFollowers(contas);
    leuSeguidores = true;
    const historico = await zHistorico();
    await zAgendados();
    const semConferir = await zChecks(new Set(posts.filter((p) => p.status === "published").map((p) => p._id)), r.retidos);
    const ressalvas = [
      r.falhou && `${r.falhou} não salvo(s)`,
      r.semNumeros && `${r.semNumeros} ainda sem números`,
      semConferir && `${semConferir} agendamento(s) sem conferir`,
      r.semId && `${r.semId} sem identificador, não salvo(s)`,
      r.conferir.length && `${r.conferir.length} para conferir à mão`,
      cortado && "lista de posts cortada no limite",
      historico.falhou && `${historico.falhou} histórico(s) com erro`,
      historico.restantes && `${historico.restantes} histórico(s) na fila`,
      historico.disputas && `${historico.disputas} histórico(s) em disputa com outra aba`,
      historico.bloqueio && `histórico bloqueado: ${historico.bloqueio}`,
    ].filter(Boolean);
    ZS.msg = [`${r.novos} post(s) novo(s), ${r.mudou} atualizado(s)`, ...ressalvas].join(", ");
    if (!r.falhou) await save("config", "zernio_sync", { quando: new Date().toISOString(), posts: posts.length });
    await est.gravarPacote();
    if (saude.seguidores) zLog("Seguidores: " + saude.seguidores);
    if (r.falhou || cortado) zLog("Coleta incompleta: " + ressalvas.join(", "));
    if (r.semId) zLog(`${r.semId} post(s) do Zernio sem identificador: nada foi gravado.`);
    if (r.conferir.length) zLog("Conferir à mão: " + r.conferir.join("; "));
  } catch (e) {
    ZS.err = zErr(e);
    zLog("Coleta falhou: " + ZS.err);
    // os seguidores não dependem da lista de posts
    if (!leuSeguidores) saude.seguidores = await zFollowers([]);
  }
  if (conexao || saude.seguidores !== antes.seguidores) await save("config", "zernio_saude", saude);
  if (manual) toast(ZS.err || ["Zernio: " + ZS.msg, zAviso() || zAvisoSeguidores()].filter(Boolean).join(". "));
  ZS.busy = false;
  render();
}
function zAuto() {
  if (!mcp || !db || loaded.size < COLS.length || document.hidden) return;
  const last = Date.parse(get("config", "zernio_sync")?.quando || "") || 0;
  if (Date.now() - last < 36e5 || Date.now() - ZS.auto < 6e5) return;
  ZS.auto = Date.now();
  zSync(false);
}
document.addEventListener("visibilitychange", zAuto);
function zLine() {
  const last = get("config", "zernio_sync")?.quando,
    [d, h] = last ? sp(last) : ["", ""];
  const t = ZS.busy
    ? "Buscando os números no Zernio…"
    : ZS.err
      ? ZS.err + (last ? ` Mostrando o que veio em ${br(d).slice(0, 5)} às ${h}.` : "")
      : last
        ? `Atualizado do Zernio em ${br(d).slice(0, 5)} às ${h}.`
        : "Ainda não puxei os números do Zernio.";
  const avisos = [zAviso(), zAvisoSeguidores()].filter(Boolean);
  return `<div class="${ZS.err ? "note" : "small muted"} zline" role="status">${esc(t)} Envios por post não vêm do Zernio: continuam manuais.</div>${avisos.map((a) => `<div class="note" role="alert">${esc(a)}</div>`).join("")}`;
}
function zImport() {
  open(
    `<h2>Importar post pela URL</h2><p class="muted">Só pra post publicado direto no LinkedIn. O que você agenda pelo painel não precisa disso.</p><form id="zf"><div class="form"><label class="wide">Link do post<input name="u" type="url" placeholder="https://www.linkedin.com/..." required></label></div><div class="acts"><button class="primary">Importar</button><button type="button" data-x>Cancelar</button></div></form>`,
  );
  $("#zf").onsubmit = async (e) => {
    e.preventDefault();
    const url = e.target.u.value.trim();
    if (!/^https:\/\/([a-z]+\.)?linkedin\.com\//i.test(url)) return toast("Cole um link https do LinkedIn.");
    const b = $("#zf .primary");
    b.disabled = true;
    b.textContent = "Importando…";
    try {
      await zRun("analytics_sync_external_posts", { account_id: ZCONTA, url });
      dlg.close();
      await zSync(true);
      if (!D.metricas.some((m) => zIds(m.url).some((i) => zIds(url).includes(i))))
        toast("Pedido feito. Se o post não apareceu, os números ainda não chegaram: atualize daqui a pouco.");
    } catch (err) {
      b.disabled = false;
      b.textContent = "Tentar de novo";
      toast(zErr(err));
    }
  };
}

/* agendamento */
const ZMEDIA = {
  jpg: "image",
  jpeg: "image",
  png: "image",
  webp: "image",
  gif: "gif",
  mp4: "video",
  mov: "video",
  webm: "video",
  pdf: "document",
};
const zText = (p) => {
  p = zRaw(p);
  return typeof p === "string" ? p : JSON.stringify(p || "");
};
function zFiles(t) {
  const urls = [...new Set(t.match(/https:\/\/[^\s"'<>,)\]]+/g) || [])];
  return urls.flatMap((url) => {
    const path = url.split(/[?#]/)[0],
      ext = path.split(".").pop().toLowerCase();
    return ZMEDIA[ext] && !/\/upload\/[a-f0-9]{32,}$/i.test(path)
      ? [{ url, type: ZMEDIA[ext], nome: decodeURIComponent(path.split("/").pop()).replace(/^\d+_[a-z0-9]+_/i, "") }]
      : [];
  });
}
const zWhen = (d, h) => `${dayName(d)} às ${h}`;
const zClear = {
  zernio_id: "",
  zernio_status: "",
  zernio_quando: "",
  zernio_texto: "",
  zernio_comentario: "",
  zernio_chave: null,
  zernio_enviado: null,
  zernio_midia: [],
  zernio_midia_nova: false,
  zernio_token: "",
  zernio_upload: "",
};
const zLive = (o) => o.zernio_id && o.zernio_status !== "published" && o.status !== "publicado";
function zWarns(o) {
  const w = [];
  if (!zLive(o)) return w;
  const [d, h] = String(o.zernio_quando || " ").split(" ");
  if (o.zernio_status === "failed" || o.zernio_status === "partial")
    w.push(
      '<div class="note">O Zernio não conseguiu publicar este post. Abra o Zernio pra ver o motivo, ou cancele e agende de novo.<div class="acts"><button type="button" data-d="zcancelar">Cancelar agendamento</button></div></div>',
    );
  else if (o.status !== "agendado")
    w.push(
      `<div class="note">A versão anterior continua agendada no Zernio${d ? " para " + esc(zWhen(d, h)) : ""} e vai ao ar assim mesmo. Aprove e atualize, ou cancele.<div class="acts"><button type="button" data-d="zcancelar">Cancelar agendamento</button></div></div>`,
    );
  if (
    o.zernio_texto &&
    (o.zernio_texto.trim() !== String(o.linkedin).trim() ||
      (o.zernio_comentario || "").trim() !== String(o.primeiro_comentario || "").trim())
  )
    w.push(
      '<div class="note">O texto ou o 1º comentário no Zernio é diferente do que está aqui.<div class="acts"><button type="button" data-d="ztexto">Trazer o do Zernio pra cá</button></div></div>',
    );
  return w;
}
function zAnexos(o, soLer) {
  const media = o.zernio_midia || [];
  const nomes = media
    .map(
      (f, i) =>
        `<span class="tag good">${esc(f.nome)}${soLer ? "" : ` <button type="button" class="zrm" data-d="zrm" data-i="${i}" aria-label="Tirar ${esc(f.nome)}">✕</button>`}</span>`,
    )
    .join("");
  const botoes = soLer
    ? ""
    : o.zernio_token
      ? `<a class="btnlink" href="${esc(o.zernio_upload)}" target="_blank" rel="noopener">1. Abrir a página de envio</a><button type="button" data-d="zchegou">2. Já enviei o arquivo</button>`
      : `<button type="button" data-d="zmidia">${media.length ? "Trocar imagem ou vídeo" : "Anexar imagem ou vídeo"}</button>`;
  const nota = media.length
    ? ""
    : o.zernio_id
      ? "A mídia que já está no Zernio continua."
      : "Nenhum arquivo anexado: o post sai só com texto.";
  return `<div class="anexo"><div class="row"><b>Arquivo anexado</b>${nomes}${botoes}</div>${nota ? `<div class="small muted">${nota}</div>` : ""}</div>`;
}
function zPanel(o, campos, sugestao, calOn) {
  return `<div class="sched"><h3>${o.zernio_id ? "Atualizar no Zernio" : "Agendar no Zernio"}</h3>
 <div class="row"><input type="date" name="agendar_data" aria-label="Data" min="${today()}" value="${esc(campos.data)}"><input type="time" name="agendar_hora" aria-label="Horário" value="${esc(campos.hora)}"></div><div class="small muted">Horário de São Paulo. ${sugestao} ${o.primeiro_comentario ? "O 1º comentário vai junto." : "Sem 1º comentário."}</div>
 <label class="zcheck"><input type="checkbox" id="zcal"${calOn ? " checked" : ""}> Também marcar na Google Agenda</label>${o.evento_id && !o.evento_proprio ? '<div class="small muted">Este post está ligado a um compromisso que já existia na sua Agenda: só o horário dele muda, o texto não vai junto.</div>' : ""}
 <div class="small muted">Nada vai para o Zernio antes de você conferir o resumo e confirmar.</div><div id="zconf" aria-live="polite"></div>
 <details class="more"><summary>Agendar por fora do Zernio</summary><div class="row"><button type="button" data-d="li">Copiar texto</button>${o.primeiro_comentario ? '<button type="button" data-d="comentario">Copiar 1º comentário</button>' : ""}${o.zernio_id ? "" : `<button type="button" data-d="hora">Salvar horário e ${o.evento_id ? "mover" : "criar"} lembrete</button><button type="button" data-d="agendei">Já agendei por fora</button>`}${o.evento_id ? '<button type="button" data-d="desvincular">Desvincular lembrete</button>' : ""}</div></details></div>`;
}
function zConfirm(lines, label) {
  return new Promise((res) => {
    const box =
      $("#zconf", dlg) ||
      (() => {
        const d = document.createElement("div");
        d.id = "zconf";
        $(".dlg", dlg).insertBefore(d, $(".dock", dlg));
        return d;
      })();
    box.innerHTML = `<div class="note" role="alertdialog" aria-label="Confirmar"><ul class="zlist">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul><div class="acts"><button type="button" class="primary" id="zsim">${esc(label)}</button><button type="button" id="znao">Voltar</button></div></div>`;
    const end = (v) => {
      if (ZS.pend?.box !== box) return;
      ZS.pend = null;
      box.innerHTML = "";
      res(v);
    };
    ZS.pend = { box, end };
    dlg.addEventListener("close", () => end(false), { once: true });
    $("#zsim", box).onclick = () => end(true);
    $("#znao", box).onclick = () => end(false);
    $("#zsim", box).scrollIntoView({ block: "center" });
    $("#zsim", box).focus();
  });
}
const zGet = async (id) => {
  const p = (await zRun("posts_get_post", { post_id: id })).post;
  if (!p?._id) throw { code: "formato", message: "não achei o post" };
  return p;
};
const zGone = (e) => /not[ _]?found|404/i.test(e?.message || "");
const zState = (p) => ({
  zernio_id: p._id,
  zernio_status: p.status,
  zernio_quando: sp(p.scheduledFor).join(" "),
  zernio_texto: p.content || "",
  zernio_comentario: zComment(p),
});
async function zAction(a, btn, c) {
  const { o, key, go, stored, frame } = c;
  const busy = (t) => {
      btn.disabled = true;
      btn.dataset.l ??= btn.textContent;
      btn.textContent = t;
    },
    free = () => {
      if (btn.isConnected) {
        btn.disabled = false;
        btn.textContent = btn.dataset.l || btn.textContent;
      }
    };
  const keepSave = async () => {
    await stored();
    frame();
  };
  if ((ZS.pend && !ZS.pend.box.querySelector("#zsim")?.isConnected) || (ZS.pend && !ZS.pend.box.isConnected)) {
    ZS.pend.end(false);
    await new Promise((r) => setTimeout(r));
  }
  if (ZS.sending) return;
  if (a === "zrm") {
    o.zernio_midia = (o.zernio_midia || []).filter((_, i) => i !== +btn.dataset.i);
    o.zernio_midia_nova = !!o.zernio_midia.length;
    return keepSave();
  }
  if (a === "ztexto") {
    if (!(await zConfirm(["O texto e o 1º comentário daqui serão substituídos pelos que estão no Zernio."], "Substituir")))
      return;
    o.linkedin_antes = o.linkedin;
    o.linkedin = o.zernio_texto;
    o.primeiro_comentario = o.zernio_comentario || "";
    if (o.status !== "rascunho") o.linkedin_aprovado = o.linkedin;
    c.approve();
    dlg.querySelectorAll("[name=linkedin],[name=primeiro_comentario]").forEach((e) => (e.value = o[e.name]));
    await keepSave();
    return toast("Texto do Zernio trazido pra cá");
  }
  ZS.sending = true;
  try {
    if (a === "zmidia") {
      busy("Gerando link…");
      const t = zText(await zCall("media_generate_upload_link", {})),
        url = t.match(/https:\/\/zernio\.com\/upload\/[A-Za-z0-9_-]+/)?.[0];
      if (!url) throw { code: "formato", message: t };
      o.zernio_upload = url;
      o.zernio_token = url.split("/").pop();
      await keepSave();
      return toast("Abra a página, envie o arquivo e volte aqui.");
    }
    if (a === "zchegou") {
      busy("Conferindo…");
      const t = zText(await zCall("media_check_upload_status", { token: o.zernio_token })),
        files = zFiles(t);
      if (files.length) {
        o.zernio_midia = files;
        o.zernio_midia_nova = true;
        o.zernio_token = o.zernio_upload = "";
        await keepSave();
        return toast("Arquivo anexado");
      }
      if (/expired|expirad/i.test(t)) {
        o.zernio_token = o.zernio_upload = "";
        await keepSave();
        return toast("O link venceu. Gere outro.");
      }
      if (/pending|haven.t uploaded/i.test(t)) return toast("O arquivo ainda não chegou no Zernio.");
      throw { code: "formato", message: t };
    }
    if (a === "zconferir") {
      busy("Conferindo…");
      const p = await zGet(o.zernio_id),
        st = zState(p);
      Object.assign(o, st);
      if (p.status === "published") {
        const [d] = sp(p.publishedAt || p.scheduledFor);
        await go(
          { status: "publicado", publicado_em: d, url_publicado: o.url_publicado || zPlat(p).platformPostUrl || "" },
          "Já está no ar!",
        );
      } else {
        if (p.status === "scheduled") {
          const [d, h] = sp(p.scheduledFor);
          Object.assign(o, { agendar_data: d, agendar_hora: h, dia_sugerido: d });
        }
        await keepSave();
        toast(
          p.status === "scheduled"
            ? "Agendado no Zernio para " + zWhen(o.agendar_data, o.agendar_hora)
            : "Situação no Zernio: " + p.status,
        );
      }
      return;
    }
    if (a === "zcancelar") {
      if (
        !(await zConfirm(
          ["O agendamento será apagado no Zernio e o post não vai ao ar.", "O texto continua aqui no painel."],
          "Cancelar o agendamento",
        ))
      )
        return;
      busy("Cancelando…");
      try {
        const p = await zGet(o.zernio_id);
        if (p.status === "published") {
          Object.assign(o, zState(p));
          await go(
            { status: "publicado", publicado_em: sp(p.publishedAt || p.scheduledFor)[0] },
            "Esse post já foi publicado, não dá pra cancelar.",
          );
          return;
        }
        await zRun("posts_delete_post", { post_id: o.zernio_id });
      } catch (e) {
        if (!zGone(e)) throw e;
      }
      Object.assign(o, zClear);
      if (o.status === "agendado") o.status = "aprovado";
      await keepSave();
      return toast("Agendamento cancelado no Zernio" + (o.evento_id ? ". O compromisso na Agenda continua lá." : ""));
    }
    if (a === "zagendar") {
      if (!c.approved()) return go({}, "");
      const d = o.agendar_data,
        h = o.agendar_hora,
        text = String(o.linkedin).trim(),
        com = String(o.primeiro_comentario || "").trim(),
        calOn = !!$("#zcal", dlg)?.checked;
      if (!d || !h) return toast("Escolha data e horário.");
      if (!text) return toast("O texto está vazio.");
      if (text.length > 3000) return toast("O texto passou de 3.000 caracteres.");
      const g = gaps(text, com);
      if (g.length) return toast("Falta preencher: " + g[0].slice(0, 50));
      const t = new Date(d + "T" + h + ":00-03:00"),
        max = new Date();
      max.setMonth(max.getMonth() + 3);
      if (!(t >= Date.now() + 10 * 60e3 && t <= max))
        return toast("Escolha um horário entre 10 minutos e 3 meses a partir de agora.");
      busy("Conferindo…");
      const media = (o.zernio_midia || []).map((f) => ({ type: f.type, url: f.url }));
      const platforms = [
        { platform: "linkedin", accountId: ZCONTA, ...(com ? { platformSpecificData: { firstComment: com } } : {}) },
      ];
      let cur = null;
      if (o.zernio_id) {
        try {
          cur = await zGet(o.zernio_id);
        } catch (e) {
          if (!zGone(e)) throw e;
          Object.assign(o, zClear);
          await keepSave();
          return toast("Esse agendamento não existe mais no Zernio. Confira e clique em Confirmar agendamento de novo.");
        }
        if (cur.status === "published") {
          Object.assign(o, zState(cur));
          await go(
            { status: "publicado", publicado_em: sp(cur.publishedAt || cur.scheduledFor)[0] },
            "Esse post já foi publicado.",
          );
          return;
        }
      }
      const lines = ["Quando: " + zWhen(d, h) + " (São Paulo)"],
        upd = {};
      if (cur) {
        if (sp(cur.scheduledFor).join(" ") !== d + " " + h || cur.status !== "scheduled") {
          upd.scheduled_for = d + "T" + h + ":00";
          upd.timezone = "America/Sao_Paulo";
          if (cur.status !== "scheduled") upd.is_draft = false;
        } else lines[0] += ", sem mudança";
        const edited =
          (cur.content || "").trim() !== String(o.zernio_enviado?.t || "").trim() ||
          zComment(cur).trim() !== String(o.zernio_enviado?.c || "").trim();
        if ((cur.content || "").trim() !== text) {
          upd.content = text;
          lines.push("Texto: o do Zernio será substituído pelo daqui");
        } else lines.push("Texto: sem mudança");
        if (zComment(cur).trim() !== com) {
          upd.platforms = platforms;
          lines.push(com ? "1º comentário: vai passar a ser “" + com.slice(0, 120) + "”" : "1º comentário: será removido");
        } else lines.push("1º comentário: sem mudança");
        if (o.zernio_midia_nova && media.length) {
          upd.media_items = media;
          lines.push("Mídia: trocar por " + o.zernio_midia.map((f) => f.nome).join(", "));
        } else lines.push("Mídia: continua a do Zernio");
        if (edited && (upd.content != null || upd.platforms))
          lines.push("Atenção: o que está no Zernio foi escrito ou editado fora do painel. Confirmando, essa versão se perde.");
        if (!Object.keys(upd).length) {
          await go({ status: "agendado", dia_sugerido: d, ...zState(cur) }, "No Zernio já está igual. Marcado como agendado.");
          return;
        }
      } else
        lines.push(
          `Texto: ${fmt(text.length)} caracteres`,
          com ? "1º comentário: “" + com.slice(0, 120) + "”" : "Sem 1º comentário",
          media.length ? "Mídia: " + o.zernio_midia.map((f) => f.nome).join(", ") : "Sem imagem ou vídeo",
        );
      const pendentes = ed.faltam(o);
      if (pendentes.length) lines.push("Materiais pendentes: " + pendentes.map((f) => f.nome.toLowerCase()).join(", "));
      const fimConexao = get("config", "zernio_saude")?.conexao?.expira;
      if (zConexao().estado === "expirada" || (fimConexao && t >= Date.parse(fimConexao)))
        lines.push("Atenção: a conexão do LinkedIn vence antes desse horário. Reconecte o Zernio, senão o post pode não sair.");
      if (!(await zConfirm(lines, cur ? "Enviar atualização ao Zernio" : "Enviar ao Zernio"))) return;
      busy(cur ? "Atualizando…" : "Agendando…");
      let id = o.zernio_id;
      if (cur) await zRun("posts_update_post", { post_id: id, ...upd });
      else {
        const body = {
            content: text,
            platforms,
            scheduled_for: d + "T" + h + ":00",
            timezone: "America/Sao_Paulo",
            external_id: key,
            ...(media.length ? { media_items: media } : {}),
          },
          sig = JSON.stringify(body);
        if (o.zernio_chave?.sig !== sig) o.zernio_chave = { k: "divino-" + key + "-" + newId(), sig };
        await stored();
        const r = await zRun("posts_create_post", { ...body, idempotency_key: o.zernio_chave.k });
        id = r.post?._id || r.post?.id || r._id;
        if (!id) throw { code: "formato", message: "o Zernio não devolveu o código do post" };
      }
      Object.assign(o, {
        zernio_id: id,
        zernio_status: "scheduled",
        zernio_quando: d + " " + h,
        zernio_texto: text,
        zernio_comentario: com,
        zernio_midia_nova: false,
        zernio_chave: null,
        zernio_enviado: { t: text, c: com },
      });
      await stored();
      let extra = "";
      try {
        const p = await zGet(id);
        Object.assign(o, zState(p));
        if (p.status !== "scheduled") {
          await keepSave();
          return toast("O Zernio guardou o post como " + p.status + ". Confira lá.");
        }
      } catch {
        extra = " Não consegui reler no Zernio: confira lá.";
      }
      if (calOn) {
        const r = await calendar(o);
        if (r.ok) {
          o.evento_id = r.id;
          o.evento_quando = r.id ? d + " " + h : "";
          extra += " Agenda marcada.";
        } else extra += " Agenda NÃO marcada: " + r.msg;
      }
      await go({ status: "agendado", dia_sugerido: d }, (cur ? "Atualizado no Zernio 🌙" : "Agendado no Zernio 🌙") + extra);
      return;
    }
  } catch (e) {
    const write = a === "zagendar" || a === "zcancelar";
    toast(zErr(e) + (write && zUnsure(e) ? " Confira no Zernio antes de tentar de novo." : ""));
  } finally {
    ZS.sending = false;
    free();
  }
}

/* ---------- eventos de interface ---------- */
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-a]");
  if (!el) return;
  e.preventDefault();
  const { a, c, id } = el.dataset,
    x = c && D[c] ? get(c, id) : null;
  if (ed.clique(a, c, id) || imp.clique(a, id) || est.clique(a, id)) return;
  if (a === "edir") {
    PC.v = "semana";
    PC.a = id;
    pview = "data";
    render();
  } else if (a === "add") edit(c);
  else if (a === "addvol")
    edit("voluntariado", null, { area: VF[id]?.[1] || "", ...(id === "voluntariado" ? { setor: F.setor || "Tecnologia" } : {}) });
  else if (a === "edit") edit(c, id);
  else if (a === "save") patch(c, id, { status: "salvo" });
  else if (a === "unsave") patch(c, id, { status: "novo" });
  else if (a === "drop") {
    const was = x.status || "novo";
    patch(c, id, { status: "descartado" });
    toast("Descartado", () => {
      patch(c, id, { status: was });
      toast("Voltou como estava");
    });
  } else if (a === "pin") patch(c, id, { fixada: x.fixada === "sim" ? "não" : "sim" });
  else if (a === "agenda") toAgenda(c, x);
  else if (a === "texto") draft(id, {}, el.dataset.canal);
  else if (a === "copiartexto") {
    const r = get("rascunhos", id);
    if (r) {
      const g = gaps(r[el.dataset.canal]).length;
      await copy(r[el.dataset.canal]);
      if (g && r[el.dataset.canal]) toast(`Copiado, mas ainda falta preencher ${g} trecho(s).`);
    }
  } else if (a === "pubs") {
    F.pub = F.pub ? undefined : 1;
    render();
  } else if (a === "pcprev") {
    pcMove(-1);
    render();
  } else if (a === "pcnext") {
    pcMove(1);
    render();
  } else if (a === "pchoje") {
    pcMove(0);
    render();
  } else if (a === "pcv") {
    PC.v = id;
    try {
      localStorage.setItem("pcv", id);
    } catch {}
    render();
  } else if (a === "pcdia") {
    const L = deliveries(D.rascunhos).filter((x) => x.date === id);
    open(
      `<h2>${dayName(id)}</h2><div class="rows">${L.map(delivRow).join("") || empty("Nada neste dia.")}</div><div class="acts"><button data-a="newday" data-c="novidade" data-id="${id}">+ Rascunho neste dia</button><button data-x>Fechar</button></div>`,
    );
  } else if (a === "textos") download("textos-por-data.md", allTexts());
  else if (a === "medir") {
    const r = get("rascunhos", id);
    if (r)
      edit("metricas", null, {
        rascunho_id: r.id,
        titulo: r.titulo,
        categoria: r.categoria,
        subtipo: r.subtipo || "",
        url: r.url_publicado,
        data: pubDate(r),
        hora: r.agendar_hora,
      });
  } else if (a === "seguir") {
    const i = el.closest(".followform").querySelector("input"),
      n = Math.floor(Number(i.value));
    if (i.value === "" || !(n >= 0)) toast("Digite o total de seguidores.");
    else {
      i.blur();
      save("seguidores", today(), { data: today(), total: n }).then((ok) => ok && toast("Anotado"));
    }
  } else if (a === "interest") {
    patch(c, id, { meu_status: "interessada" });
    toast("Marcado");
  } else if (a === "verpauta") verPauta(c, id);
  else if (a === "passo") {
    const r = get("rascunhos", id);
    if (r) draft(id, {}, "linkedin", { preparar: r.status === "aprovado" });
  } else if ((a === "draft" || a === "aceitar") && x) {
    const pauta = rascunhoDaPauta(x, c, CATS),
      t = x.titulo || x.repo || String(x.texto).slice(0, 70),
      from = ["topicos", "ideias", "projetos"].includes(c),
      k = c + "/" + id,
      was = x.status || "novo";
    if (from && was !== "usado") patch(c, id, { status: "usado" });
    const plano = planoDaPauta(x, D.importados);
    draft(
      null,
      {
        ...pauta,
        titulo: t,
        origem: k,
        ...(from ? ed.herdar(x) : {}),
        ...(plano.hora ? { hora_planejada: plano.hora } : {}),
      },
      "linkedin",
      { salvar: a === "aceitar" },
    );
    if (from && was !== "usado")
      dlg.addEventListener(
        "close",
        () => {
          const novo = D.rascunhos.find((q) => q.origem === k);
          if (novo) ed.associar(x, novo.id);
          else if (get(c, id)?.status === "usado") patch(c, id, { status: was });
        },
        { once: true },
      );
  } else if (a === "opcoes") optsDialog(id);
  else if (a === "edsem") {
    edOff = id === "0" ? 0 : edOff + +id;
    render();
  } else if (a === "escolher") chooseOpt(id);
  else if (a === "checkin") checkin();
  else if (a === "newday") draft(null, { categoria: c, dia_sugerido: id });
  else if (a === "desc") {
    F.desc = F.desc ? undefined : 1;
    render();
  } else if (a === "layout") {
    editing = !editing;
    render();
  } else if (["up", "down", "wide", "hide", "show"].includes(a)) {
    const l = layout(),
      i = l.ordem.indexOf(id);
    if (a === "hide") l.ocultos = [...l.ocultos, id];
    if (a === "show") l.ocultos = l.ocultos.filter((k) => k !== id);
    if (a === "wide") l.cheios = l.cheios.includes(id) ? l.cheios.filter((k) => k !== id) : [...l.cheios, id];
    if (a === "up" || a === "down") {
      const vis = l.ordem.filter((k) => !l.ocultos.includes(k)),
        other = vis[vis.indexOf(id) + (a === "up" ? -1 : 1)];
      if (other) {
        const j = l.ordem.indexOf(other);
        [l.ordem[i], l.ordem[j]] = [l.ordem[j], l.ordem[i]];
      }
    }
    saveLayout(l);
  } else if (a === "sort") {
    F.sort = id;
    render();
  } else if (a === "import") importCSV();
  else if (a === "export") download("metricas-linkedin.csv", toCSV());
  else if (a === "analyze") analyze();
  else if (a === "zsync") zSync(true);
  else if (a === "zurl") zImport();
  else if (a === "backup") download(`divino-backup-${today()}.json`, JSON.stringify(D, null, 1));
  else if (a === "restaurar") restore();
  else if (a === "antigos") {
    F.old = F.old ? undefined : 1;
    render();
  } else if (a === "hpost") {
    F.h_post = id || undefined;
    render();
  } else if (a === "hre") zReconsultar(id);
  else if (a === "hresumo")
    download(`resumo-posts-${today()}.json`, JSON.stringify(resumoDaTela(D.metricas, historicos(), F, new Date()), null, 1));
  else if (a === "mtab") {
    mtab = el.dataset.id;
    render();
  } else if (a === "radar") {
    rtab = id;
    store("radar", id);
    render();
  } else if (a === "vdesc") {
    F.vdesc = F.vdesc ? undefined : 1;
    render();
  } else if (a === "vdrop") {
    const was = x.meu_status || "";
    await patch(c, id, { meu_status: "não quero" });
    toast("Vaga descartada", async () => {
      await patch(c, id, { meu_status: was });
      toast("Voltou como estava");
    });
  } else if (a === "vrest") {
    await patch(c, id, { meu_status: "" });
    toast("Vaga restaurada");
  } else if (a === "evtab") {
    etab = id;
    store("eventosAba", id);
    F.evold = undefined;
    render();
  } else if (a === "evold") {
    F.evold = F.evold ? undefined : 1;
    render();
  } else if (a === "evadd") {
    edit("eventos", null, { tipo: etab === "desafios" ? "Hackathon" : "Evento" });
  } else if (a === "evset") {
    const x = get("eventos", id),
      v = el.dataset.v;
    if (x) {
      const was = x.meu_status || "",
        to = was === v ? "" : v;
      if (await patch("eventos", id, { meu_status: to }))
        toast(to ? "Marcado: " + v : "Marca removida", () => patch("eventos", id, { meu_status: was }));
    }
  } else if (a === "vi") {
    const n = get("config", "agenda_novidades");
    if (n) await save("config", "agenda_novidades", { ...n, visto: n.rodada });
  } else if (a === "vista") {
    pview = id;
    try {
      localStorage.setItem("pauta", id);
    } catch {}
    render();
  } else if (a === "mais") more();
  else if (a === "semana") {
    calWeek = id === "0" ? "" : addDays(calWeek || curWeek(), +id);
    SEL = {};
    render();
  } else if (a === "recarregar") {
    if (!mcp) return toast("Agenda indisponível nesta visualização.");
    el.disabled = true;
    calOff?.();
    calOff = null;
    const wk = tab === "agenda" ? calWeek || curWeek() : curWeek();
    await reload(wk);
    watchWeek(wk);
    render();
    if (CAL.state === "ok") toast("Agenda atualizada");
  } else if (a === "evento2") other(id);
  else if (a === "ivok") ivApply();
  else if (a === "ivno") ivSave({ plano: { ...ivDoc().plano, estado: "cancelado" } }).then(() => render());
  else if (a === "ivlimpa") {
    const o = { ...ivDoc() };
    await ivSave({ msgs: [], plano: null });
    render();
    toast("Conversa limpa", () => ivSave({ msgs: o.msgs, plano: o.plano }));
  } else if (a === "cper") {
    F.cper = id;
    render();
  } else if (a === "ivgpt") ivGpt();
  else if (a === "ivre") {
    const t = IV.fail;
    IV.fail = "";
    const l = [...(ivDoc().msgs || [])];
    while (l.length && l.at(-1).q !== "eu") l.pop();
    l.pop();
    await ivSave({ msgs: l });
    ivSend(t);
  } else if (a === "evcopia") toast("Isso é uma cópia, só pra consulta. Pra mudar, espere a Agenda voltar.");
  else if (a === "limpar") {
    const o = F.vord;
    F = {};
    if (o) F.vord = o;
    render();
  } else if (a === "lmais") {
    lmax += 20;
    render();
  } else if (a === "pxre") pxLoad(true);
  else if (a === "ofr") {
    ofr = id;
    store("oportAba", id);
    render();
  } else if (a === "choque")
    proMuricy("Resolve os choques de horário dos próximos 7 dias. As entrevistas não podem mudar. Me mostra as opções antes.");
  else if (a === "fechar") {
    const o = get("config", "resumo") || {};
    if (await save("config", "resumo", { ultima: wkKey(), quando: today(), antes: o.ultima || "" }))
      toast("Semana revisada. Mandou bem!");
  } else if (a === "bkagora") {
    el.disabled = true;
    toast("Fazendo a cópia…");
    const ok = await autoBackup(true);
    render();
    toast(ok ? "Cópia de segurança feita" : "Não consegui fazer a cópia agora");
  } else if (a === "vtab") {
    F = {};
    vtab = id;
    vmax = 24;
    store("vagasAba", id);
    render();
  } else if (a === "vmais") {
    vmax += 48;
    render();
  } else if (a === "vexp") {
    const w = vaga(id) || {},
      was = { status: w.status, motivo: w.motivo || "", encerrada_em: w.encerrada_em || "" };
    if (await vpatch(id, { status: "descartada", motivo: EXP, encerrada_em: today() }))
      toast("Marcada como expirada. Foi pra Encerradas", () => vpatch(id, was));
  } else if (a === "vst") vstatus(id, el.dataset.k);
  else if (a === "vcv") {
    await copy(cvPrompt(vaga(id)));
    open(
      `<h2>Agora é no ChatGPT</h2><p>A instrução já está copiada. Cole na conversa onde ele tem o seu currículo.</p><p class="small muted">Quando se candidatar, volte aqui e toque em “Já me candidatei”.</p><div class="acts"><a class="btnlink" href="https://chatgpt.com/" target="_blank" rel="noopener">Abrir o ChatGPT</a><button data-x>Fechar</button></div>`,
    );
  } else if (a === "vcopia") copy(vaga(id)?.resposta_texto);
  else if (a === "vresp") {
    const w = { ...vaga(id) };
    if (await vpatch(id, { resposta_status: "respondida", ...(w.status === "pendente" ? { status: "em_processo" } : {}) }))
      toast("Anotado: respondida", () => vpatch(id, { resposta_status: w.resposta_status, status: w.status }));
  } else if (a === "vlimpa") {
    const l = vagas().filter((v) => v.status === "avaliar" && v.analisada && days(v.analisada) > 21);
    if (await ask(`Tirar ${l.length} vagas antigas da lista? Elas continuam em Encerradas.`, "Tirar")) {
      for (const v of l) {
        await vpatch(v.id, { status: "descartada", motivo: "Vaga antiga" });
        await pause(80);
      }
      toast(l.length + " vagas tiradas da lista");
    }
  } else if (a === "agload") trLoad();
  else if (a === "aghist") agHist(id);
  else if (a === "agrun") agDo(id, true);
  else if (a === "agon") agDo(id);
  else if (a === "showdesc") {
    F.showdesc = !F.showdesc;
    render();
  } else if (a === "showst") {
    const w = get("shows", id)?.meu_status || "";
    await patch("shows", id, { meu_status: el.dataset.k });
    toast(el.dataset.k ? "Tirado da lista" : "Voltou pra lista", () => patch("shows", id, { meu_status: w }));
  } else if (a === "showag") showAg(id);
  else if (a === "evento") eventDialog(id);
  else if (a === "novoev") eventDialog(null, id);
  else if (a === "menu") {
    setMini(!mini);
  } else if (a === "grupo") {
    shut_[id] = !shut_[id];
    store("grupos", JSON.stringify(shut_));
    render();
  } else if (a === "fazer") {
    const k = el.dataset.k,
      r_ = get("rascunhos", id);
    if (k === "seguidores") followers();
    else if (k === "semana") {
      calWeek = "";
      location.hash = "agenda";
    } else if (k === "escolher") optsDialog(id);
    else if (k === "semposto") {
      edOff = Math.round(
        (new Date(addDays(id, -dow(id)) + "T12:00") - new Date(addDays(monday(), dow(today()) === 6 ? 7 : 0) + "T12:00")) /
          6048e5,
      );
      location.hash = "pauta";
    } else if (k === "vresponder") {
      vtab = "responder";
      location.hash = "vagas";
    } else if (k === "vnovas") {
      vtab = "novas";
      location.hash = "vagas";
    } else if (k === "agruim" || k === "custo") location.hash = "agentes";
    else if (k === "choque" || k === "fechar") location.hash = "resumo";
    else if (k === "checkin") checkin();
    else if (!r_) return;
    else if (k === "medir")
      edit("metricas", null, {
        rascunho_id: r_.id,
        titulo: r_.titulo,
        categoria: r_.categoria,
        subtipo: r_.subtipo || "",
        url: r_.url_publicado,
        data: pubDate(r_),
        hora: r_.agendar_hora,
      });
    else {
      draft(id, {}, el.dataset.canal);
      if (k === "preencher") dlg.jump?.();
    }
  }
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.f) {
    F[t.dataset.f] = t.value === "" && t.dataset.f !== "dias" ? undefined : t.value;
    render();
  } else if (t.dataset.sel) {
    const k = t.dataset.sel;
    SEL[k] = t.checked;
    render();
    document.querySelector(`[data-sel="${CSS.escape(k)}"]`)?.focus();
  } else if (t.dataset.ev) patch("eventos", t.dataset.ev, { meu_status: t.value });
});
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "limf") return;
  e.preventDefault();
  const v = Math.max(0, Number($("#lim").value) || 0),
    { id: _, ...o } = get("config", "custos") || {};
  document.activeElement?.blur();
  if (await save("config", "custos", { ...o, limite: v })) toast(v ? "Limite salvo. Eu aviso no Hoje" : "Sem limite");
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "ivf") return;
  e.preventDefault();
  const v = $("#ivt").value;
  if (!v.trim()) return;
  $("#ivt").value = "";
  IV.sent = true;
  ivSend(v);
});
document.addEventListener("keydown", (e) => {
  if (e.target.id === "ivt" && e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer:fine)").matches) {
    e.preventDefault();
    $("#ivf").requestSubmit();
  }
});
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "cfg") return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target));
  document.activeElement?.blur();
  if (await save("config", "agentes", v)) {
    cfgDraft = {};
    toast("Preferências salvas");
  }
});
document.addEventListener("input", (e) => {
  if (e.target.closest?.("#cfg")) cfgDraft[e.target.name] = e.target.value;
});
let drag = null;
document.addEventListener("dragstart", (e) => {
  const v = e.target.closest?.("[data-evdrag]");
  if (v) {
    evdrag = v.dataset.evdrag;
    e.dataTransfer.setData("text/plain", "x");
    return;
  }
});
document.addEventListener("dragover", (e) => {
  if (!evdrag) return;
  const l = e.target.closest("[data-evlane]");
  if (!l) return;
  e.preventDefault();
  document.querySelectorAll(".lane").forEach((x) => x.classList.toggle("over", x === l));
});
document.addEventListener("drop", async (e) => {
  if (!evdrag) return;
  e.preventDefault();
  const id = evdrag,
    l = e.target.closest("[data-evlane]");
  evdrag = null;
  if (!l) return;
  const x = get("eventos", id),
    to = l.dataset.evlane,
    was = x?.meu_status || "";
  if (!x || was === to) return render();
  if (await patch("eventos", id, { meu_status: to }))
    toast(`Movido pra “${l.getAttribute("aria-label")}”`, () => patch("eventos", id, { meu_status: was }));
});
document.addEventListener("dragend", () => {
  evdrag = null;
});
let evdrag = null;
document.addEventListener("dragstart", (e) => {
  const t = e.target.closest?.("[data-drag],[data-w]");
  if (!t) return;
  drag = t.dataset.drag ? { d: t.dataset.drag } : { w: t.dataset.w };
  e.dataTransfer.setData("text/plain", "x");
});
document.addEventListener("dragover", (e) => {
  if (!drag) return;
  const t = e.target.closest(drag.d ? "[data-lane]" : "[data-w]");
  if (!t) return;
  e.preventDefault();
  if (drag.d) {
    document.querySelectorAll(".lane").forEach((l) => l.classList.toggle("over", l === t));
  }
});
document.addEventListener("drop", (e) => {
  if (!drag) return;
  e.preventDefault();
  const t = e.target.closest(drag.d ? "[data-lane]" : "[data-w]");
  if (t) {
    if (drag.d) {
      const to = t.dataset.lane,
        x = get("rascunhos", drag.d);
      if (!x || x.status === to) {
      } else if (zLive(x)) {
        draft(drag.d);
        toast("Post agendado no Zernio: use os botões do post.");
      } else if (to === "rascunho" || to === "descartado") {
        const was = x.status === "agendado";
        patch("rascunhos", drag.d, { status: to, ...(was ? { linkedin_agendado: whenTxt(x) || "data não anotada" } : {}) });
        if (was || x.evento_id) toast("Movido. Confira o agendamento no LinkedIn e o lembrete na Agenda: eles continuam lá.");
      } else {
        draft(drag.d);
        toast("Use os botões do post pra avançar de etapa.");
      }
    } else if (t.dataset.w !== drag.w) {
      const l = layout(),
        to = l.ordem.indexOf(t.dataset.w);
      l.ordem.splice(l.ordem.indexOf(drag.w), 1);
      l.ordem.splice(to, 0, drag.w);
      saveLayout(l);
    }
  }
  drag = null;
});
document.addEventListener("dragend", () => {
  drag = null;
  document.querySelectorAll(".lane").forEach((l) => l.classList.remove("over"));
});
const tip = $("#tip");
function showTip(t, x, y) {
  tip.textContent = t.dataset.tip;
  tip.style.display = "block";
  tip.style.left = Math.min(x + 12, innerWidth - tip.offsetWidth - 8) + "px";
  tip.style.top = Math.max(8, y - tip.offsetHeight - 8) + "px";
}
document.addEventListener("mousemove", (e) => {
  const t = e.target.closest?.("[data-tip]");
  t ? showTip(t, e.clientX, e.clientY) : (tip.style.display = "none");
});
document.addEventListener("focusin", (e) => {
  if (e.target.dataset?.tip) {
    const r = e.target.getBoundingClientRect();
    showTip(e.target, r.left, r.top);
  }
});
document.addEventListener("focusout", () => (tip.style.display = "none"));
$("#busca").oninput = (e) => {
  q = norm(e.target.value.trim());
  render();
};
const noSearch = () => {
  q = "";
  $("#busca").value = "";
  render();
};
document.addEventListener("click", (e) => {
  if (q && e.target.closest("#nav a,#tabbar a")) noSearch();
});
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && dlg.open) {
    e.preventDefault();
    dlg.persist?.();
    return;
  }
  if (e.key === "Escape" && e.target.id === "busca" && q) {
    e.preventDefault();
    noSearch();
    return;
  }
  if (e.key === "/" && !dlg.open && !e.ctrlKey && !e.metaKey && !e.target.closest?.("input,textarea,select,[contenteditable]")) {
    e.preventDefault();
    $("#busca").focus();
  }
});
$("#capturar").onclick = () => edit("notas");
const isDark = () =>
  document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme:dark)").matches;
const label = () => {
  const d = isDark();
  $("#tema").innerHTML = `${d ? "☀" : "☾"}<span> ${d ? "Claro" : "Escuro"}</span>`;
};
$("#tema").onclick = () => {
  const n = isDark() ? "light" : "dark";
  document.documentElement.dataset.theme = n;
  try {
    localStorage.setItem("tema", n);
  } catch {}
  label();
};
try {
  const t = localStorage.getItem("tema");
  if (t) document.documentElement.dataset.theme = t;
} catch {}
label();
addEventListener("hashchange", () => {
  q = "";
  $("#busca").value = "";
  F = {};
  lmax = 12;
  vmax = 24;
  alias();
  render();
  scrollTo(0, 0);
});
{
  const m = moonInfo();
  $("#lua").textContent = "☾ hoje: " + m.name;
}
alias();
boot();
