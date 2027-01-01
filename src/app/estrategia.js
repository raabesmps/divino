/** Telas da inteligência estratégica (E5). As regras estão em src/core/avaliacoes.ts; aqui se desenha e se grava. */
import {
  ESTADOS_DO_PERFIL,
  NOMES_DAS_SOMAS,
  NOMES_DOS_GRUPOS,
  SITUACOES_DA_RECOMENDACAO,
  editarAvaliacao,
  fechamentoDasEspontaneas,
  finalizarAvaliacao,
  indicadoresDoPeriodo,
  lerConfigAvaliacoes,
  lerPerfil,
  montarRelatorio,
  novaAvaliacao,
  pacoteDoCadinho,
  periodoDiario,
  periodoSemanal,
  quinzenas,
  registrarItem,
  relatorioEmMarkdown,
  revisarAvaliacao,
  salvarRecomendacao,
  trimestres,
} from "../core/avaliacoes";
import { somarDias } from "../core/datas";
import { hojeNoFuso, lerProjeto, revisarMetas } from "../core/projeto5k";

const ABAS = [
  ["metas", "Metas"],
  ["avaliacoes", "Avaliações"],
  ["relatorios", "Relatórios"],
  ["perfil", "Checklist do perfil"],
  ["decisoes", "Decisões"],
];
const TIPOS = {
  parcial: "Avaliação parcial",
  completa: "Ciclo de 28 dias",
  quinzenal: "Quinzenal",
  trimestral: "Trimestral",
  diario: "Diário",
  semanal: "Semanal",
};
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const COR_DO_PERFIL = { adequado: "good", concluido: "good", melhorar: "warn", execucao: "blue" };
/** Dias que o pacote semanal do Cadinho olha para trás: uma semana só não dá amostra. */
export const JANELA_DO_CADINHO = 28;

export function estrategia(ctx) {
  const { D, esc, br, fmt, get, save, open, ask, dlg, toast, render, download, newId, historicos } = ctx;
  const $ = (s) => dlg.querySelector(s);
  let aba = "metas",
    aberta = "",
    previa = "";
  /** O que está sendo digitado sobrevive a um redesenho da tela (sincronização, outra aba). */
  const digitando = {};
  document.addEventListener("input", (e) => {
    const k = e.target.dataset?.e5;
    if (k) digitando[aberta + ":" + k] = e.target.value;
  });
  const limpar = () => Object.keys(digitando).forEach((k) => delete digitando[k]);

  const projeto = () => lerProjeto(get("config", "projeto5k"));
  const hoje = () => hojeNoFuso(new Date(), projeto().fuso);
  const configuracao = () => lerConfigAvaliacoes(get("config", "avaliacoes"));
  const dados = () => ({
    projeto: projeto(),
    seguidores: D.seguidores,
    metricas: D.metricas,
    rascunhos: D.rascunhos,
    historicos: historicos(),
    experimentos: D.experimentos,
    configExperimento: get("config", "experimento"),
    sincronizado_em: sincronizado(),
  });
  const calcular = (periodo) => indicadoresDoPeriodo(dados(), periodo, new Date(), hoje());
  const quinzenais = () => quinzenas(configuracao(), projeto().baselineData, hoje());
  const periodos = () => [...quinzenais(), ...trimestres(projeto().inicio.slice(0, 4))];
  const versoesDe = (id) => D.avaliacoes.filter((a) => a.periodo?.id === id).sort((a, b) => a.versao - b.versao);
  const sincronizado = () => get("config", "zernio_sync")?.quando || "";
  const relatorio = (periodo, avaliacao) =>
    montarRelatorio(avaliacao?.indicadores ?? calcular(periodo), {
      agora: new Date(),
      recomendacoes: D.recomendacoes,
      avaliacao,
    });

  const dia = (s) => (s ? br(s) : "—");
  const nd = '<span class="p5k-nd">indisponível</span>';
  const um = (v) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const ou = (v, f = fmt) => (v === null || v === undefined ? nd : f(v));
  const porcento = (v) => um(v * 100) + "%";
  const botao = (a, id, rotulo, cls = "", extra = "") =>
    `<button type="button" class="mini ${cls}" data-a="${a}" data-id="${esc(id)}" ${extra}>${rotulo}</button>`;
  const tabela = (rotulo, cabeca, linhas) =>
    `<div class="scroll" tabindex="0" role="region" aria-label="${rotulo}"><table><thead><tr>${cabeca.map((c, i) => `<th${i ? ' class="n"' : ""}>${c}</th>`).join("")}</tr></thead><tbody>${linhas}</tbody></table></div>`;
  const linha = (celulas) => `<tr>${celulas.map((c, i) => `<td${i ? ' class="n"' : ""}>${c}</td>`).join("")}</tr>`;
  const lista = (l, vazio = "Nenhum.") =>
    l.length ? `<ul class="small">${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="small muted">${vazio}</p>`;

  /* ---------- números de um período ---------- */
  function numeros(i) {
    const s = i.seguidores;
    const cartao = (rotulo, valor, nota = "") =>
      `<div class="card kpi"><span>${rotulo}</span><b>${valor}</b><div class="delta">${nota}</div></div>`;
    const leitura = (l) => (l ? `${l.origem} · ${dia(l.data)}` : "sem leitura no começo ou no fim do período");
    const kpis =
      cartao("Seguidores iniciais", ou(s.inicial?.total), leitura(s.inicial)) +
      cartao("Seguidores finais", ou(s.final?.total), leitura(s.final)) +
      cartao("Crescimento líquido", ou(s.crescimento), `meta do mês ${ou(s.meta)}`) +
      cartao("Ritmo por semana", ou(s.ritmo_por_semana, um), `necessário ${ou(s.necessario_por_semana, um)}`) +
      cartao("Publicações", fmt(i.publicacoes), `por semana: ${ou(i.frequencia_por_semana, um)}`);
    const dims = (titulo, l) =>
      l.length
        ? tabela(
            titulo,
            [titulo, "Posts", "Impressões (mediana D+7)", "Engajamento (mediana D+7)"],
            l
              .map((x) =>
                linha([
                  esc(x.nome),
                  fmt(x.posts),
                  x.impressoes.amostra_suficiente ? fmt(x.impressoes.mediana) : "amostra insuficiente",
                  x.engajamento.amostra_suficiente ? porcento(x.engajamento.mediana) : "amostra insuficiente",
                ]),
              )
              .join(""),
          )
        : "";
    const grupos = i.grupos
      .map(
        (g) =>
          `<details class="card e5-grupo"${g.grupo === "organico" ? " open" : ""}><summary><b>${NOMES_DOS_GRUPOS[g.grupo]}</b> <span class="muted">${fmt(g.publicacoes)} publicação(ões)</span></summary>${
            !g.totais_agregados_validos
              ? '<p class="small">Sem totais agregados: em post só de anúncio valem apenas os dados do próprio anúncio.</p></details>'
              : `<p class="small muted">Totais agregados por publicação.</p>${tabela(
                  "Totais " + NOMES_DOS_GRUPOS[g.grupo],
                  ["Métrica", "Total observado", "Posts com número"],
                  Object.entries(g.totais)
                    .map(([k, v]) => linha([NOMES_DAS_SOMAS[k], ou(v.total), `${v.observacoes}/${v.posts}`]))
                    .join(""),
                )}${dims("Pilar", g.por_pilar)}${dims("Categoria", g.por_categoria)}${dims("Formato", g.por_formato)}</details>`
          }`,
      )
      .join("");
    const posts = i.posts.length
      ? `<details class="card e5-grupo"><summary><b>Por publicação</b></summary>${tabela(
          "Publicações do período",
          ["Publicação", "Impressões D+7", "Seguidores atribuídos"],
          i.posts
            .map((p) => linha([`${dia(p.data)} · ${esc(p.titulo)}`, ou(p.impressoes_d7), ou(p.seguidores_atribuidos)]))
            .join(""),
        )}</details>`
      : "";
    const maior = Math.max(1, ...i.evolucao_mensal.map((m) => Math.abs(m.crescimento ?? 0)));
    const meses =
      i.periodo.tipo === "trimestral"
        ? `<div class="card"><h2>Evolução mensal</h2>${
            i.evolucao_mensal.length
              ? `<ul class="p5k-barras">${i.evolucao_mensal
                  .map(
                    (m) =>
                      `<li><span>${MESES[+m.mes.slice(5) - 1]}</span><div><i style="width:${(Math.abs(m.crescimento ?? 0) / maior) * 100}%"></i></div><small>${fmt(m.total)} em ${dia(m.lido_em)}${m.crescimento === null ? "" : ` (${m.crescimento > 0 ? "+" : ""}${fmt(m.crescimento)})`}</small></li>`,
                  )
                  .join("")}</ul>`
              : '<p class="small muted">Sem leituras no período.</p>'
          }</div>`
        : "";
    const experimentos = `<div class="card"><h2>Experimentos</h2>${
      i.experimentos.length
        ? tabela(
            "Experimentos do período",
            ["Experimento", "Associados", "Medidos", "Amostra orgânica"],
            i.experimentos
              .map((e) =>
                linha([esc(e.titulo), fmt(e.associados), fmt(e.medidos), e.amostra_suficiente ? "suficiente" : "insuficiente"]),
              )
              .join(""),
          )
        : '<p class="small muted">Nenhum experimento no período.</p>'
    }</div>`;
    const cobertura = i.cobertura.map((c) => `${c.marco.replace("d", "D+")}: ${c.medidos}/${c.elegiveis}`).join(" · ");
    return `<div class="kpis">${kpis}</div>${grupos || '<div class="card">Nenhuma publicação no período.</div>'}${posts}${meses}${experimentos}
    <div class="card"><h2>Métricas publicitárias verificadas</h2>${
      i.anuncios.posts_com_anuncio_declarado
        ? `<p class="small">Posts com anúncio: ${fmt(i.anuncios.posts_com_anuncio_declarado)} · com dados do anúncio: ${fmt(i.anuncios.com_dados_do_anuncio)} · sem dados: ${fmt(i.anuncios.sem_dados_do_anuncio)}</p><p class="small">Impressões do anúncio: ${ou(i.anuncios.impressoes.total)} · cliques: ${ou(i.anuncios.cliques.total)}</p>`
        : '<p class="small muted">Nenhum anúncio declarado no período.</p>'
    }</div>
    <div class="card"><h2>Cobertura e limitações</h2><p class="small">Coorte de publicações do período. Data de corte: ${dia(i.calculado_ate)}. Métricas lidas em: ${i.leitura_das_metricas.ate ? dia(i.leitura_das_metricas.ate) : nd}.</p><p class="small">Snapshots medidos/elegíveis: ${cobertura}</p><p class="small">Investimento publicitário confirmado: ${i.investimento_confirmado.total === null ? nd : "R$ " + um(i.investimento_confirmado.total)}</p><p class="small"><b>Métricas ausentes:</b> ${i.ausentes.length ? esc(i.ausentes.join(", ")) : "nenhuma"}</p>${lista(i.limitacoes)}</div>`;
  }

  /* ---------- avaliações ---------- */
  function situacao(p) {
    const v = versoesDe(p.id).at(-1);
    if (v) return v.status === "finalizada" ? [`✓ finalizada v${v.versao}`, "good"] : [`rascunho v${v.versao}`, "blue"];
    if (p.inicio > hoje()) return ["ainda não começou", ""];
    if (p.fim > hoje()) return ["em andamento", ""];
    return ["a fazer", "warn"];
  }
  function listaDeAvaliacoes() {
    const bloco = (titulo, l, extra = "") =>
      `<div class="card"><h2>${titulo}</h2>${extra}<div class="rows">${l
        .map((p) => {
          const [texto, cor] = situacao(p);
          return `<div class="e5-linha"><div class="t"><b>${TIPOS[p.tipo]}${p.tipo === "trimestral" ? " " + p.id.slice(-2) : ""}</b><div class="small muted">${dia(p.inicio)} a ${dia(p.fim)}</div></div><span class="tag ${cor}">${texto}</span>${botao("e5abrir", p.id, "Abrir")}</div>`;
        })
        .join("")}</div></div>`;
    const c = configuracao();
    return (
      bloco(
        "Quinzenais",
        quinzenais(),
        `<p class="small muted">Depois de ${dia(c.datas.at(-1))}, uma a cada ${c.cadencia} dias. O acompanhamento mensal continua em Metas. ${botao("e5cadencia", "", "Mudar cadência")}</p>`,
      ) + bloco("Trimestrais", trimestres(projeto().inicio.slice(0, 4)))
    );
  }
  function detalhe(p) {
    const versoes = versoesDe(p.id);
    const a = versoes.find((v) => v.id === previa) || versoes.at(-1);
    const i = a?.indicadores ?? calcular(p);
    const travada = a?.status === "finalizada";
    const campo = (k, rotulo) =>
      `<label class="e5-campo">${rotulo}${travada ? `<p class="e5-texto">${esc(a[k] || "Nada registrado.")}</p>` : `<textarea data-e5="${k}" rows="3">${esc(digitando[p.id + ":" + k] ?? a?.[k] ?? "")}</textarea>`}</label>`;
    const recomendacoes = D.recomendacoes.filter((r) => r.data >= p.inicio && r.data <= p.fim);
    const acoes = [];
    if (!a && p.inicio <= hoje()) acoes.push(botao("e5salvar", p.id, "Salvar rascunho", "primary"));
    if (a && !travada)
      acoes.push(
        botao("e5salvar", p.id, "Salvar rascunho", "primary"),
        botao("e5numeros", p.id, "Atualizar números"),
        botao("e5finalizar", p.id, "Finalizar", "gold"),
      );
    if (travada && a === versoes.at(-1)) acoes.push(botao("e5revisar", p.id, "Criar revisão"));
    if (i.periodo.inicio <= hoje()) acoes.push(botao("e5md", p.id, "Baixar Markdown"), botao("e5json", p.id, "Baixar JSON"));
    if (p.tipo === "trimestral") acoes.push(botao("e5metas", p.id, "Revisar metas"));
    return `<div class="e5-cab">${botao("e5voltar", "", "← Avaliações")}<h2>${TIPOS[p.tipo]} · ${dia(p.inicio)} a ${dia(p.fim)}</h2></div>
    ${
      a
        ? `<div class="note">${travada ? `Finalizada em ${dia(a.finalizada_em.slice(0, 10))}. Os números ficam como estavam naquele dia.` : `Rascunho salvo em ${dia(a.atualizada_em.slice(0, 10))}, com números até ${dia(i.calculado_ate)}.`}</div>`
        : `<div class="note">${p.inicio > hoje() ? "O período ainda não começou." : `Prévia calculada agora, até ${dia(i.calculado_ate)}. Nada foi salvo.`}</div>`
    }
    ${versoes.length > 1 ? `<div class="acts" role="group" aria-label="Versões">${versoes.map((v) => botao("e5versao", v.id, "Versão " + v.versao, "", `aria-pressed="${v === a}"`)).join("")}</div>` : ""}
    ${numeros(i)}
    <div class="card"><h2>Recomendações do período</h2>${lista(
      recomendacoes.map((r) => `${r.acao} (${r.situacao})`),
      "Nenhuma registrada.",
    )}${botao("e5rec", "", "Nova recomendação")}</div>
    <div class="card">${campo("observacoes", "Observações")}${campo("decisoes", "Decisões da Raabe")}${p.tipo === "trimestral" ? campo("proposta", "Proposta de revisão da estratégia") : ""}<div class="acts">${acoes.join("")}</div></div>`;
  }

  /* ---------- relatórios ---------- */
  function relatorios() {
    const h = hoje();
    const opcoes = [periodoDiario(h), periodoSemanal(h), ...periodos().filter((p) => p.inicio <= h)];
    const vista = opcoes.find((p) => p.id === previa);
    return `<div class="card"><h2>Relatórios exportáveis</h2><p class="small muted">JSON e Markdown, só com números e registros do painel. Período já finalizado usa os números congelados.</p><div class="rows">${opcoes
      .map(
        (p) =>
          `<div class="e5-linha"><div class="t"><b>${TIPOS[p.tipo]}${p.tipo === "trimestral" ? " " + p.id.slice(-2) : ""}</b><div class="small muted">${dia(p.inicio)} a ${dia(p.fim)}</div></div>${botao("e5ver", p.id, "Ver")}${botao("e5md", p.id, "Markdown")}${botao("e5json", p.id, "JSON")}</div>`,
      )
      .join("")}</div></div>
    ${vista ? `<div class="card"><h2>Prévia</h2><pre class="e5-previa eu" tabindex="0">${esc(relatorioEmMarkdown(relatorio(vista, finalizada(vista.id))))}</pre></div>` : ""}
    <div class="card"><h2>Pacote do Cadinho</h2><p class="small muted">Números prontos dos últimos ${JANELA_DO_CADINHO} dias para a leitura de domingo. O Cadinho interpreta, não recalcula. ${get("config", "cadinho")?.gerado_em ? `Gravado em ${dia(get("config", "cadinho").gerado_em.slice(0, 10))}.` : "Ainda não foi gravado."}</p>${botao("e5cadinho", "", "Baixar pacote")}</div>`;
  }
  const finalizada = (id) =>
    versoesDe(id)
      .filter((a) => a.status === "finalizada")
      .at(-1);

  /* ---------- checklist do perfil ---------- */
  function perfil() {
    const itens = lerPerfil(D.perfil);
    const nome = Object.fromEntries(ESTADOS_DO_PERFIL);
    const avaliados = itens.filter((i) => i.status !== "nao_avaliado").length;
    const grupos = [...new Set(itens.map((i) => i.grupo))];
    return `<div class="note">${avaliados} de ${itens.length} itens avaliados. Nada aqui muda o perfil no LinkedIn.</div>${grupos
      .map(
        (g) =>
          `<div class="card"><h2>${g}</h2><div class="rows">${itens
            .filter((i) => i.grupo === g)
            .map(
              (i) =>
                `<div class="e5-linha"><div class="t"><b>${i.titulo}</b><div class="small muted">${i.ultima_verificacao ? `verificado em ${dia(i.ultima_verificacao)}` : "nunca verificado"}${i.prioridade ? ` · prioridade ${i.prioridade}` : ""}${i.proxima_revisao ? ` · revisar em ${dia(i.proxima_revisao)}` : ""}</div>${i.observacao ? `<div class="small">${esc(i.observacao)}</div>` : ""}</div><span class="tag ${COR_DO_PERFIL[i.status] || ""}">${nome[i.status]}</span>${botao("e5item", i.id, "Verificar", "", `aria-label="Verificar ${i.titulo}"`)}</div>`,
            )
            .join("")}</div></div>`,
      )
      .join("")}`;
  }
  const opcoes = (l, atual) =>
    l.map(([v, t]) => `<option value="${esc(v)}"${v === atual ? " selected" : ""}>${esc(t)}</option>`).join("");
  const PRIORIDADES = [
    ["", "—"],
    ["alta", "alta"],
    ["média", "média"],
    ["baixa", "baixa"],
  ];
  const formulario = (id) => Object.fromEntries(new FormData($("#" + id)));
  function dialogoItem(id) {
    const i = lerPerfil(D.perfil).find((x) => x.id === id);
    const nome = Object.fromEntries(ESTADOS_DO_PERFIL);
    open(`<h2>${i.titulo}</h2><form id="e5f" class="form">
      <label>Status<select name="status">${opcoes(ESTADOS_DO_PERFIL, i.status)}</select></label>
      <label>Prioridade<select name="prioridade">${opcoes(PRIORIDADES, i.prioridade)}</select></label>
      <label class="wide">Observação<textarea name="observacao" rows="3">${esc(i.observacao)}</textarea></label>
      <label>Próxima revisão<input type="date" name="proxima_revisao" value="${esc(i.proxima_revisao)}"></label>
      <div class="acts wide"><button class="primary">Registrar verificação</button></div></form>
      <h3>Histórico</h3>${lista(
        [...i.historico].reverse().map((h) => `${br(h.em)}: ${nome[h.status]}${h.observacao ? " · " + h.observacao : ""}`),
        "Nenhuma verificação ainda.",
      )}`);
    $("#e5f").onsubmit = async (e) => {
      e.preventDefault();
      if (await save("perfil", id, registrarItem(i, formulario("e5f"), hoje()))) {
        dlg.close();
        render();
        toast("Verificação registrada");
      }
    };
  }

  /* ---------- recomendações e decisões ---------- */
  function decisoes() {
    const recs = [...D.recomendacoes].sort((a, b) => String(b.data).localeCompare(String(a.data)));
    const registradas = D.avaliacoes.filter((a) => a.status === "finalizada" && a.decisoes);
    return `<div class="card"><h2>Recomendações e decisões</h2><p class="small muted">Registrar aqui não altera calendário, metas, agendamentos nem investimentos.</p><div class="acts">${botao("e5rec", "", "Nova recomendação", "primary")}</div><div class="rows">${
      recs
        .map(
          (r) =>
            `<div class="e5-linha"><div class="t"><b>${esc(r.acao)}</b><div class="small muted">${dia(r.data)} · prioridade ${esc(r.prioridade)}${r.responsavel ? " · " + esc(r.responsavel) : ""}</div><div class="small">${esc(r.fundamentacao)}</div>${r.decisao ? `<div class="small"><b>Decisão:</b> ${esc(r.decisao)}</div>` : ""}</div><span class="tag">${esc(r.situacao)}</span>${botao("e5rec", r.id, "Abrir")}</div>`,
        )
        .join("") || '<p class="small muted">Nenhuma recomendação registrada.</p>'
    }</div></div>
    <div class="card"><h2>Decisões nas avaliações finalizadas</h2>${lista(
      registradas.map((a) => `${br(a.periodo.inicio)} a ${br(a.periodo.fim)} (v${a.versao}): ${a.decisoes}`),
      "Nenhuma ainda.",
    )}</div>`;
  }
  function dialogoRecomendacao(id) {
    const r = id ? get("recomendacoes", id) : null;
    const texto = (k, rotulo, linhas = 2) =>
      `<label class="wide">${rotulo}<textarea name="${k}" rows="${linhas}">${esc(r?.[k] || "")}</textarea></label>`;
    open(`<h2>${r ? "Recomendação" : "Nova recomendação"}</h2><form id="e5f" class="form">
      ${texto("acao", "Ação sugerida")}${texto("fundamentacao", "Fundamentação")}${texto("indicadores", "Indicadores utilizados")}${texto("limitacoes", "Limitações")}
      <label>Prioridade<select name="prioridade">${opcoes(PRIORIDADES.slice(1), r?.prioridade || "média")}</select></label>
      <label>Responsável<input name="responsavel" value="${esc(r?.responsavel || "Raabe")}"></label>
      <label>Situação<select name="situacao">${opcoes(
        SITUACOES_DA_RECOMENDACAO.map((s) => [s, s]),
        r?.situacao || "proposta",
      )}</select></label>
      ${texto("decisao", "Decisão final")}
      <div class="acts wide"><button class="primary">Salvar</button></div></form>`);
    $("#e5f").onsubmit = async (e) => {
      e.preventDefault();
      const novo = salvarRecomendacao(r, formulario("e5f"), new Date());
      if (novo.erro) return toast(novo.erro);
      if (await save("recomendacoes", r?.id || newId(), novo.doc)) {
        dlg.close();
        render();
        toast("Recomendação salva");
      }
    };
  }

  /* ---------- gravações ---------- */
  const digitado = () =>
    Object.fromEntries([...document.querySelectorAll("[data-e5]")].map((el) => [el.dataset.e5, el.value.trim()]));
  const atualDe = (id) => versoesDe(id).at(-1);
  async function gravar(resultado, aviso) {
    if (resultado.erro) return toast(resultado.erro);
    const { id, ...doc } = resultado.doc;
    if (await save("avaliacoes", id, doc)) {
      previa = "";
      limpar();
      render();
      toast(aviso);
    }
  }
  async function acao(a, id) {
    const p = periodos().find((x) => x.id === id);
    if (!p) return;
    const atual = atualDe(id);
    const texto = digitado();
    const agora = new Date();
    if (a === "e5salvar") {
      if (atual) return gravar(editarAvaliacao(atual, texto, agora), "Rascunho salvo");
      return gravar({ doc: { ...novaAvaliacao(calcular(p), agora), ...texto } }, "Rascunho salvo");
    }
    if (!atual) return;
    if (a === "e5numeros")
      return gravar(editarAvaliacao(atual, { ...texto, indicadores: calcular(p) }, agora), "Números atualizados");
    if (a === "e5revisar") return gravar(revisarAvaliacao(atual, D.avaliacoes, calcular(p), agora), "Revisão criada");
    const ok = await ask("Finalizar esta avaliação? Os números e textos deixam de mudar.", "Aprovar e finalizar");
    if (!ok) return;
    const editada = editarAvaliacao(atual, texto, agora);
    if (editada.erro) return toast(editada.erro);
    return gravar(finalizarAvaliacao(editada.doc, true, agora), "Avaliação finalizada");
  }
  function dialogoCadencia() {
    const c = configuracao();
    open(
      `<h2>Cadência das avaliações</h2><form id="e5f" class="form"><label>A cada quantos dias<input type="number" name="cadencia" min="7" max="92" value="${c.cadencia}"></label><div class="acts wide"><button class="primary">Salvar</button></div></form>`,
    );
    $("#e5f").onsubmit = async (e) => {
      e.preventDefault();
      const novo = lerConfigAvaliacoes({ datas: c.datas, cadencia: formulario("e5f").cadencia });
      if (await save("config", "avaliacoes", novo)) {
        dlg.close();
        render();
        toast("Cadência salva");
      }
    };
  }
  function dialogoMetas(id) {
    const p = periodos().find((x) => x.id === id);
    const plano = projeto();
    const vigente = plano.versoes.at(-1);
    const de = somarDias(p.fim, 1) > hoje() ? somarDias(p.fim, 1) : hoje();
    open(`<h2>Revisar metas</h2><p class="small muted">Cria a versão ${vigente.versao + 1}. As anteriores continuam guardadas e valem para os períodos passados.</p><form id="e5f" class="form">
      ${vigente.curva.map((n, i) => `<label>${MESES[i]}<input type="number" min="1" required name="m${i}" value="${n}"></label>`).join("")}
      <label>Vale a partir de<input type="date" name="de" required min="${hoje()}" value="${de}"></label>
      <label class="wide">Motivo<textarea name="motivo" rows="2" required></textarea></label>
      <div class="acts wide"><button class="primary">Continuar</button></div></form>`);
    $("#e5f").onsubmit = async (e) => {
      e.preventDefault();
      const f = formulario("e5f");
      const curva = vigente.curva.map((_, i) => Number(f["m" + i]));
      if (!f.motivo.trim()) return toast("Escreva o motivo.");
      if (f.de < hoje()) return toast("A revisão não pode valer para o passado.");
      if (!(await ask(`Aprovar a versão ${vigente.versao + 1} das metas, a partir de ${br(f.de)}?`, "Aprovar revisão"))) return;
      try {
        if (await save("config", "projeto5k", revisarMetas(plano, f.de, curva, f.motivo.trim()))) {
          render();
          toast("Nova versão das metas salva");
        }
      } catch (erro) {
        toast(erro.message);
      }
    };
  }
  function baixar(a, id) {
    const h = hoje();
    const p = [periodoDiario(h), periodoSemanal(h), ...periodos()].find((x) => x.id === id);
    if (!p) return;
    const versoes = versoesDe(id);
    // na tela da avaliação sai a versão que está à vista; na lista, a última finalizada
    const avaliacao = aba === "avaliacoes" ? versoes.find((v) => v.id === previa) || versoes.at(-1) : finalizada(id);
    const r = relatorio(p, avaliacao);
    if (a === "e5json") download(`${r.identificador}.json`, JSON.stringify(r, null, 1));
    else download(`${r.identificador}.md`, relatorioEmMarkdown(r));
  }

  const espontaneas = () => fechamentoDasEspontaneas(dados(), D.insights, new Date(), hoje());
  const avisoDoFechamento = () => {
    const f = espontaneas();
    return f?.situacao === "pendente"
      ? `<div class="note" role="status">O fechamento das espontâneas (${dia(f.fim)}) está pendente: a avaliação ainda não foi gravada.</div>`
      : "";
  };

  function pacote() {
    const h = hoje();
    const periodo = { id: "c-" + h, tipo: "semanal", inicio: somarDias(h, 1 - JANELA_DO_CADINHO), fim: h };
    return {
      gerado_em: new Date().toISOString(),
      sincronizado_em: sincronizado() || null,
      janela_em_dias: JANELA_DO_CADINHO,
      ...pacoteDoCadinho(calcular(periodo)),
      espontaneas: espontaneas(),
    };
  }

  return {
    tela(metas) {
      const nav = `<div class="seg rtabs e5-abas" role="group" aria-label="Áreas do Projeto 5K">${ABAS.map(([k, n]) => `<button type="button" data-a="e5aba" data-id="${k}" aria-pressed="${aba === k}">${n}</button>`).join("")}</div>`;
      if (aba === "metas") return nav + avisoDoFechamento() + metas();
      const p = aba === "avaliacoes" && periodos().find((x) => x.id === aberta);
      const corpo =
        aba === "avaliacoes"
          ? p
            ? detalhe(p)
            : listaDeAvaliacoes()
          : aba === "relatorios"
            ? relatorios()
            : aba === "perfil"
              ? perfil()
              : decisoes();
      return `${nav}${avisoDoFechamento()}<section class="e5 p5k" aria-label="Inteligência estratégica">${corpo}</section>`;
    },
    /** Grava os números prontos para a tarefa de domingo ler. */
    gravarPacote: () => save("config", "cadinho", pacote()),
    clique(a, id) {
      if (!a?.startsWith("e5")) return false;
      if (a === "e5aba") {
        limpar();
        [aba, aberta, previa] = [id, "", ""];
      } else if (a === "e5abrir") [aberta, previa] = [id, ""];
      else if (a === "e5voltar") {
        limpar();
        [aberta, previa] = ["", ""];
      } else if (a === "e5versao" || a === "e5ver") previa = id;
      else if (a === "e5item") return (dialogoItem(id), true);
      else if (a === "e5rec") return (dialogoRecomendacao(id), true);
      else if (a === "e5cadencia") return (dialogoCadencia(), true);
      else if (a === "e5metas") return (dialogoMetas(id), true);
      else if (a === "e5md" || a === "e5json") return (baixar(a, id), true);
      else if (a === "e5cadinho") {
        download(`pacote-cadinho-${hoje()}.json`, JSON.stringify(pacote(), null, 1));
        return true;
      } else return (acao(a, id), true);
      render();
      return true;
    },
  };
}
