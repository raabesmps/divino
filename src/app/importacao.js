/** Acompanhamento da importação das pautas. As regras estão em src/core/importacao.ts. */
import { planejarImportacao, resolverConflito } from "../core/importacao";
import { semPostNoPainel } from "../core/editorial";
import { somarDias } from "../core/datas";

export function importacao(ctx) {
  const { D, esc, br, get, save, ask, toast, render, today, ref } = ctx;
  let previa = null;
  let entrada = null;
  let avisoDeLeitura = "";

  const ultima = () => [...D.importacoes].sort((a, b) => String(b.quando).localeCompare(String(a.quando)))[0];
  const abertos = () => D.conflitos.filter((c) => c.status === "aberto");
  const pendentes = () => D.importados.filter((r) => r.materiais?.some((m) => !m.anexado_em));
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
      ["Vinculados", r.vinculados],
      ["Substituídos", r.substituidos],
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
            .map((c) =>
              c.tipo === "colisao"
                ? `<article class="item"><b>Identificador repetido: ${esc(c.doc_id)}</b><ul class="small">${c.itens.map((i) => `<li>${esc([i.origem_id, i.tipo, i.arquivo].filter(Boolean).join(" · "))}</li>`).join("")}</ul><p class="small muted">Nada foi gravado. Corrija o id na origem.</p><div class="acts"><button class="mini" data-a="impvisto" data-id="${esc(c.id)}">Já conferi</button></div></article>`
                : `<article class="item"><b>${esc(c.doc_id)}</b><div class="small muted">${esc(c.arquivo)}</div>${c.campos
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
                  .map((m, n) =>
                    m.anexado_em
                      ? ""
                      : `<li>${esc([m.nome, m.tipo, m.idioma, "v" + m.versao, m.arquivo, m.alt].filter(Boolean).join(" · "))}${m.reconferir ? ' <span class="tag warn">mudou, confira de novo</span>' : ""} <button class="mini" data-a="impanexado" data-id="${esc(r.id + "|" + n)}">Já anexei</button></li>`,
                  )
                  .join("")}</ul></article>`,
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
          ].join("")}${[
            ...previa.vinculados.map((n) => `<li>Vinculado: ${esc(n.origem_id)} → ${esc(n.pauta)}</li>`),
            ...previa.substituidos.map((n) => `<li>Substituído: ${esc(n.origem_id)}</li>`),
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
    conflitos: D.conflitos,
    externos: semPostNoPainel(get("config", "zernio_agendados")?.itens || [], D.rascunhos, today()),
    reconciliacao: get("config", "reconciliacao_importacao") || null,
  });

  /** Lê o documento no banco, não a cópia da tela. Sem banco (demonstração), vale a tela. */
  async function atual(colecao, id) {
    const r = ref(colecao + "/" + id);
    if (!r?.get) return get(colecao, id);
    const s = await r.get();
    if (s.metadata?.fromCache) throw new Error("a leitura veio do cache");
    return s.exists ? { ...s.data(), id } : undefined;
  }
  /** O painel como está agora, só nos documentos que o plano toca. */
  async function frescos(plano) {
    const base = existentes();
    for (const g of plano.gravar) {
      if (!base[g.colecao]) continue;
      const d = await atual(g.colecao, g.id);
      base[g.colecao] = base[g.colecao].filter((x) => x.id !== g.id).concat(d ? [d] : []);
    }
    return base;
  }
  /** Uma importação ou decisão por vez entre abas. Não impede o agente, que só cria o que não existe. */
  async function comTrava(f) {
    const r = ref("config/trava_importacao");
    try {
      if (r?.acquire && !(await r.acquire({ holder: dono, ttlMs: 60_000 })).acquired)
        return toast("Outra importação está em andamento. Tente em um minuto.");
      await f();
    } catch (e) {
      toast("Nada foi gravado: " + (e.message || e.code));
    }
    render();
  }
  const dono = "aba-" + Math.random().toString(36).slice(2, 10);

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
    entrada = { arquivos, commit: "manual", hoje: today(), agora: new Date().toISOString() };
    previa = planejarImportacao({ ...entrada, existentes: existentes() });
    render();
  }
  const assinatura = (p) => JSON.stringify(p.gravar);

  async function gravar(itens) {
    for (const g of itens) {
      // conteúdo só é criado: se alguém criou no meio do caminho, o que está lá fica
      if (["topicos", "ideias", "rascunhos"].includes(g.colecao) && !g.troca && (await atual(g.colecao, g.id))) continue;
      if (!(await save(g.colecao, g.id, JSON.parse(JSON.stringify(g.doc))))) return false;
    }
    return true;
  }

  const confirmar = () => comTrava(confirmado);
  async function confirmado() {
    const plano = planejarImportacao({ ...entrada, existentes: await frescos(previa) });
    if (assinatura(plano) !== assinatura(previa)) {
      previa = plano;
      return toast("O painel mudou depois da prévia. Confira a nova prévia.");
    }
    previa = null;
    const ok = await gravar(plano.gravar);
    const quando = plano.resumo.quando;
    await save("importacoes", "manual-" + quando.replace(/\D/g, "").slice(0, 14), { ...plano.resumo, origem: "manual" });
    toast(ok ? "Importação concluída" : "Parou no meio. Rode de novo: o que já entrou não é repetido.");
  }

  async function decidir(id, escolha) {
    const c = D.conflitos.find((x) => x.id === id);
    if (!c) return;
    if (escolha === "github" && !(await ask("Trocar o texto do painel pelo do GitHub?", "Usar o do GitHub"))) return;
    await comTrava(async () => {
      const agoraNoBanco = await atual("conflitos", id);
      if (!agoraNoBanco) return;
      const r = resolverConflito(
        agoraNoBanco,
        await atual(c.colecao, c.doc_id),
        await atual("importados", c.doc_id),
        escolha,
        new Date().toISOString(),
      );
      if (r.erro) return toast(r.erro);
      // a troca escolhida por ela é a única escrita sobre conteúdo que já existe
      const itens = r.gravar.map((g) => (["topicos", "ideias", "rascunhos"].includes(g.colecao) ? { ...g, troca: true } : g));
      if (await gravar(itens)) toast(r.aviso || "Conflito resolvido");
    });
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
      else if (a === "impvisto") {
        const c = D.conflitos.find((x) => x.id === id);
        if (c) save("conflitos", id, { ...c, status: "resolvido", resolvido_em: new Date().toISOString() });
      } else if (a === "impanexado") {
        const [doc, n] = id.split("|");
        const r = D.importados.find((x) => x.id === doc);
        if (r)
          save("importados", doc, {
            ...r,
            materiais: r.materiais.map((m, i) => (i === +n ? { ...m, anexado_em: today(), reconferir: false } : m)),
          });
      } else return false;
      return true;
    },
  };
}
