/** Acompanhamento da importação das pautas. As regras estão em src/core/importacao.ts. */
import { planejarImportacao, resolverConflito } from "../core/importacao";
import { semPostNoPainel } from "../core/editorial";
import { somarDias } from "../core/datas";

export function importacao(ctx) {
  const { D, esc, br, get, save, ask, toast, render, today } = ctx;
  let previa = null;
  let avisoDeLeitura = "";

  const ultima = () => [...D.importacoes].sort((a, b) => String(b.quando).localeCompare(String(a.quando)))[0];
  const abertos = () => D.conflitos.filter((c) => c.status === "aberto");
  const pendentes = () => D.importados.filter((r) => r.materiais?.length && !r.materiais_anexados);
  const proximoSabado = () => {
    let d = today();
    while (new Date(d + "T12:00:00").getDay() !== 6 || (d === today() && new Date().getHours() >= 16)) d = somarDias(d, 1);
    return d;
  };

  const numeros = (r) =>
    `<div class="e5nums">${[
      ["Novos", r.novos],
      ["Repetidos", r.repetidos],
      ["Mudaram no GitHub", r.atualizados],
      ["Inválidos", r.invalidos],
    ]
      .map(([n, v]) => `<div class="card"><div class="small muted">${n}</div><b>${v ?? "—"}</b></div>`)
      .join("")}</div>`;

  const erros = (r) =>
    (r.erros?.length
      ? `<ul class="small">${r.erros.map((e) => `<li>${esc(e.arquivo)}: ${esc(e.erros.join("; "))}</li>`).join("")}</ul>`
      : "") + (r.avisos?.length ? `<ul class="small muted">${r.avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : "");

  function tela() {
    const u = ultima();
    const conflitos = abertos();
    const materiais = pendentes();
    return `<section class="card"><h2>Última importação</h2>${
      u
        ? `<p class="small muted">${br(String(u.quando).slice(0, 10))} · ${esc(u.origem || "agente")} · commit <code>${esc(String(u.commit || "—").slice(0, 12))}</code></p>${numeros(u)}${erros(u)}`
        : '<p class="muted">Nenhuma importação registrada por este importador ainda.</p>'
    }<p class="small muted">Próxima importação automática: ${br(proximoSabado())} às 16h.</p></section>
    <section class="card"><h2>Conflitos (${conflitos.length})</h2>${
      conflitos.length
        ? conflitos
            .map(
              (c) =>
                `<article class="item"><b>${esc(c.doc_id)}</b><div class="small muted">${esc(c.arquivo)}</div>${c.campos
                  .map(
                    (x) =>
                      `<details><summary>${esc(x.campo)}</summary><p class="small muted">No painel</p><pre class="imp">${esc(x.painel)}</pre><p class="small muted">No GitHub</p><pre class="imp">${esc(x.github)}</pre></details>`,
                  )
                  .join(
                    "",
                  )}<div class="acts"><button class="mini" data-a="impmanter" data-id="${esc(c.id)}">Manter o do painel</button><button class="mini" data-a="impgithub" data-id="${esc(c.id)}">Usar o do GitHub</button></div></article>`,
            )
            .join("")
        : '<p class="muted">Nada para decidir.</p>'
    }</section>
    <section class="card"><h2>Materiais para anexar à mão (${materiais.length})</h2>${
      materiais.length
        ? materiais
            .map(
              (r) =>
                `<article class="item"><b>${esc(r.origem_id)}</b><ul class="small">${r.materiais
                  .map(
                    (m) =>
                      `<li>${esc([m.nome, m.tipo, m.idioma, "v" + m.versao, m.arquivo, m.alt].filter(Boolean).join(" · "))}</li>`,
                  )
                  .join(
                    "",
                  )}</ul><div class="acts"><button class="mini" data-a="impanexado" data-id="${esc(r.id)}">Já anexei</button></div></article>`,
            )
            .join("")
        : '<p class="muted">Nenhum material pendente.</p>'
    }</section>
    <section class="card"><h2>Importar à mão</h2><p class="small muted">Escolha arquivos do repositório de pautas (.json e, se houver artigo ou briefing, os .md). Primeiro aparece a prévia; nada é gravado sem a sua confirmação.</p><input type="file" id="imparquivos" multiple accept=".json,.md" aria-label="Arquivos de pautas">${avisoDeLeitura ? `<p class="small">${esc(avisoDeLeitura)}</p>` : ""}${
      previa
        ? `<h3>Prévia</h3>${numeros(previa.resumo)}${erros(previa.resumo)}<ul class="small">${[
            ...previa.novos.map(
              (n) => `<li>Novo: ${esc(n.titulo)} (${esc(n.colecao)}${n.dia_sugerido ? ", " + br(n.dia_sugerido) : ""})</li>`,
            ),
            ...previa.atualizados.map((n) => `<li>Conflito: ${esc(n.titulo)}</li>`),
          ].join(
            "",
          )}</ul><div class="acts">${previa.gravar.length ? '<button class="primary" data-a="impconfirmar">Confirmar importação</button>' : '<span class="muted small">Nada a gravar.</span>'}<button data-a="impcancelar">Fechar prévia</button></div>`
        : ""
    }</section>`;
  }

  /** O navegador não diz a pasta: ela é deduzida pelo tipo do arquivo. */
  const caminho = (nome, texto) => {
    if (nome.endsWith(".md")) return `artigos/${nome}`;
    let tipo = "";
    try {
      tipo = JSON.parse(texto).tipo;
    } catch {}
    return `${tipo === "ideias" ? "banco" : tipo === "planejamento" ? "planejamento" : "pautas"}/${nome}`;
  };

  const existentes = () => ({
    topicos: D.topicos,
    ideias: D.ideias,
    rascunhos: D.rascunhos,
    importados: D.importados,
    externos: semPostNoPainel(get("config", "zernio_agendados")?.itens || [], D.rascunhos, today()),
  });

  async function ler(lista) {
    avisoDeLeitura = "";
    const arquivos = [];
    for (const f of lista) {
      if (f.size > 500_000 || !/\.(json|md)$/.test(f.name)) {
        avisoDeLeitura = `${f.name} ficou de fora (só .json e .md de até 500 KB).`;
        continue;
      }
      const texto = await f.text();
      arquivos.push({ caminho: caminho(f.name, texto), texto });
    }
    previa = planejarImportacao({
      arquivos,
      commit: "manual",
      existentes: existentes(),
      hoje: today(),
      agora: new Date().toISOString(),
    });
    render();
  }

  async function gravar(itens) {
    for (const g of itens) if (!(await save(g.colecao, g.id, JSON.parse(JSON.stringify(g.doc))))) return false;
    return true;
  }

  async function confirmar() {
    const plano = previa;
    previa = null;
    const ok = await gravar(plano.gravar);
    const quando = plano.resumo.quando;
    await save("importacoes", "manual-" + quando.replace(/\D/g, "").slice(0, 14), { ...plano.resumo, origem: "manual" });
    toast(ok ? "Importação concluída" : "Parou no meio. Rode de novo: o que já entrou não é repetido.");
    render();
  }

  async function decidir(id, escolha) {
    const c = D.conflitos.find((x) => x.id === id);
    if (!c) return;
    if (escolha === "github" && !(await ask("Trocar o texto do painel pelo do GitHub?", "Usar o do GitHub"))) return;
    const r = resolverConflito(
      c,
      D[c.colecao].find((x) => x.id === c.doc_id),
      D.importados.find((x) => x.id === c.doc_id),
      escolha,
      new Date().toISOString(),
    );
    if (r.erro) return toast(r.erro);
    if (await gravar(r.gravar)) toast("Conflito resolvido");
    render();
  }

  document.addEventListener("change", (e) => {
    if (e.target.id !== "imparquivos" || !e.target.files.length) return;
    ler([...e.target.files]);
    e.target.value = "";
  });

  return {
    tela,
    quantos: () => abertos().length + pendentes().length,
    clique(a, id) {
      if (a === "impconfirmar" && previa) confirmar();
      else if (a === "impcancelar") {
        previa = null;
        render();
      } else if (a === "impmanter") decidir(id, "painel");
      else if (a === "impgithub") decidir(id, "github");
      else if (a === "impanexado") {
        const r = D.importados.find((x) => x.id === id);
        if (r) save("importados", id, { ...r, materiais_anexados: today() });
      } else return false;
      return true;
    },
  };
}
