/** Telas da operação editorial. As regras estão em src/core/editorial.ts; aqui se desenha e se grava. */
import {
  DECISOES,
  ETAPAS,
  ETAPAS_DA_IDEIA,
  ETAPAS_DA_PAUTA,
  FORMATOS,
  ID_DO_ANTIGO,
  IDIOMAS,
  INDICADORES,
  MATERIAIS,
  PARADAS,
  PRIORIDADES,
  checklist,
  dataPlanejada,
  etapaDaIdeia,
  etapaDaPauta,
  filtrarItens,
  horaPlanejada,
  itensDoCalendario,
  lerConfigEditorial,
  lerExperimentos,
  mudarEtapa,
  noBanco,
  nomeDaEtapa,
  ordenarBanco,
  proximoCodigo,
  rascunhoDaIdeia,
  semPostNoPainel,
  resultadoDoExperimento,
  resumoAnual,
  revisarPlano,
  validarExperimento,
} from "../core/editorial";
import { lerProjeto } from "../core/projeto5k";

const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
const DIAS_LONGOS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const CANAIS = { linkedin: "LinkedIn", medium: "Medium", devto: "dev.to" };
const SITUACAO_MATERIAL = { ok: ["✓", "good"], na: ["—", ""], falta: ["!", "warn"] };
const REAL = {
  zernio: "agendado no Zernio",
  fora: "agendado por fora",
  publicado: "publicado",
  "": "só planejamento",
};

export function editorial(ctx) {
  const { D, esc, br, fmt, pct, get, save, open, ask, dlg, toast, render, today, isOpt, match, CATS } = ctx;
  const $ = (s, raiz = dlg) => raiz.querySelector(s);
  const dia = (s) => (s ? br(s).slice(0, 5) : "sem data");
  const um = (v) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

  const config = () => lerConfigEditorial(get("config", "editorial"));
  const radar = () => [...D.topicos.map((x) => ({ ...x, _c: "topicos" })), ...D.ideias.map((x) => ({ ...x, _c: "ideias" }))];
  const pautas = () => D.rascunhos.filter((r) => !isOpt(r));
  const experimentos = () => lerExperimentos(D.experimentos, get("config", "experimento"), today());
  const leituraExterna = () => get("config", "zernio_agendados") || {};
  const externos = () => semPostNoPainel(leituraExterna().itens || [], D.rascunhos, today());
  /** Diz quando a consulta dos agendados não valeu, para a falta de um item não parecer confirmação. */
  function avisoExternos() {
    const l = leituraExterna();
    if (!l.erro) return "";
    const antes = l.quando ? ` Mostrando o que foi lido em ${dia(l.quando.slice(0, 10))}.` : "";
    return `<div class="note" role="status">Agendamentos feitos direto no Zernio não foram conferidos: ${esc(l.erro)}${antes}</div>`;
  }
  const itens = () => {
    return itensDoCalendario({
      externos: externos(),
      rascunhos: pautas(),
      ideias: radar(),
      experimentos: experimentos(),
      projeto: lerProjeto(get("config", "projeto5k")),
    });
  };

  const etapaTag = (e) => (e ? `<span class="tag ed-e ed-e-${e}">${esc(nomeDaEtapa(e))}</span>` : "");
  const opcoes = (lista, atual, vazio) =>
    (vazio === undefined ? "" : `<option value="">${esc(vazio)}</option>`) +
    lista
      .map((o) => {
        const [v, n] = Array.isArray(o) ? o : [o, o];
        return `<option value="${esc(v)}"${v === atual ? " selected" : ""}>${esc(n)}</option>`;
      })
      .join("");
  const filtro = (k, rotulo, lista) =>
    `<select data-f="${k}" aria-label="${rotulo}">${opcoes(lista, ctx.F()[k] || "", `${rotulo}: tudo`)}</select>`;
  const filtros = () =>
    `<div class="ed-filtros">${filtro("edEtapa", "Status", [...ETAPAS, ...PARADAS])}${filtro("edPilar", "Pilar", config().pilares)}${filtro("edCanal", "Canal", Object.entries(CANAIS))}${filtro(
      "edExp",
      "Experimento",
      experimentos().map((e) => [e.id, e.titulo]),
    )}</div>`;
  const filtrados = () =>
    filtrarItens(itens(), { etapa: ctx.F().edEtapa, pilar: ctx.F().edPilar, canal: ctx.F().edCanal, experimento: ctx.F().edExp });

  /* ---------- marcas no calendário de semana e mês ---------- */
  /** Ideias, experimentos, marcos e pautas paradas, por dia. As pautas vivas o calendário já mostra. */
  function extras() {
    const por = {};
    for (const i of itens()) {
      const parada = i.etapa === "cancelada" && get("rascunhos", i.id)?.cancelamento;
      if (i.natureza === "pauta" ? !parada : i.etapa === "cancelada") continue;
      (por[i.data] ??= []).push(chip(i));
    }
    return por;
  }
  function chip(i) {
    const sinal = { ideia: "◇", experimento: "⚗", marco: "★", pauta: "✕", externo: "↗" }[i.natureza];
    const nome = {
      ideia: "Pauta planejada",
      experimento: "Experimento",
      marco: "Marco do Projeto 5K",
      pauta: "Cancelada",
      externo: "Agendamento externo",
    }[i.natureza];
    return `<button type="button" class="cchip ed-chip ed-${i.natureza}" data-a="edabrir" data-c="${esc(i.colecao)}" data-id="${esc(i.id)}" title="${esc(nome)}: ${esc(i.titulo)}"><b aria-hidden="true">${sinal}</b> <span class="sr">${nome}: </span>${i.natureza === "externo" ? esc(i.hora) + " " : ""}${esc(i.titulo)}</button>`;
  }

  /* ---------- visão anual ---------- */
  let ano = 0;
  function anual() {
    const y = ano || Number(today().slice(0, 4));
    const meses = resumoAnual(filtrados(), y);
    const t = today();
    const marca = (l) =>
      l.some((i) => i.etapa === "publicada")
        ? "pub"
        : l.some((i) => i.etapa === "agendada")
          ? "ag"
          : l.some((i) => i.etapa === "aprovada")
            ? "ap"
            : l.some((i) => i.natureza === "pauta" && !["cancelada", "adiada"].includes(i.etapa))
              ? "prod"
              : l.some((i) => i.natureza === "ideia")
                ? "ideia"
                : l.some((i) => i.natureza === "pauta")
                  ? "parada"
                  : "";
    const grade = (m) => {
      const pad = (new Date(m.mes + "-01T12:00:00").getDay() + 6) % 7;
      return `<div class="ed-mini">${["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => `<i aria-hidden="true">${d}</i>`).join("")}${"<span></span>".repeat(pad)}${m.dias
        .map((d) => {
          const extra = d.itens.filter((i) => i.natureza === "marco" || i.natureza === "experimento");
          const n = d.itens.length - extra.length;
          const rotulo = `${br(d.data)}: ${n} ${n === 1 ? "item" : "itens"}${extra.length ? ", " + extra.map((i) => i.titulo).join("; ") : ""}`;
          return `<button type="button" class="${marca(d.itens)}${extra.length ? " marco" : ""}${d.data === t ? " hoje" : ""}" data-a="edir" data-id="${d.data}" title="${esc(rotulo)}">${Number(d.data.slice(8))}${n > 1 ? `<sup aria-hidden="true">${n}</sup>` : ""}<span class="sr">${esc(rotulo)}</span></button>`;
        })
        .join("")}</div>`;
    };
    return `<div class="card" style="margin-bottom:14px"><div class="head"><h2>Calendário anual de ${y}</h2><span class="sp"></span><button class="mini" data-a="edano" data-id="${y - 1}" aria-label="Ano anterior">‹</button><button class="mini" data-a="edano" data-id="0">Este ano</button><button class="mini" data-a="edano" data-id="${y + 1}" aria-label="Próximo ano">›</button></div>
    <p class="small muted">Planejamento não é agendamento: nada daqui vai para o Zernio sozinho.</p>${avisoExternos()}${filtros()}
    <div class="small muted ed-legenda"><span class="pub"></span>publicada <span class="ag"></span>agendada <span class="ap"></span>aprovada <span class="prod"></span>em produção <span class="ideia"></span>planejada <span class="parada"></span>adiada ou cancelada <span class="marco"></span>marco ou experimento</div>
    <div class="ed-ano">${meses
      .map(
        (m, i) =>
          `<section><h3>${MESES[i]}</h3><div class="small muted">${m.total} ${m.total === 1 ? "pauta" : "pautas"}${m.agendadas ? ` · ${m.agendadas} agendada(s)` : ""}${m.publicadas ? ` · ${m.publicadas} publicada(s)` : ""}</div>${grade(m)}</section>`,
      )
      .join("")}</div></div>`;
  }

  /* ---------- produção ---------- */
  function linha(r) {
    const e = etapaDaPauta(r);
    const c = checklist(r, config().obrigatorios);
    const data = dataPlanejada(r),
      hora = horaPlanejada(r);
    const parada = r.adiado?.motivo || r.cancelamento?.motivo;
    const materiais = !c.avaliado
      ? ""
      : c.completa
        ? '<span class="tag good">materiais completos</span>'
        : `<span class="tag warn">incompleta: falta ${esc(c.faltam.map((f) => f.nome.toLowerCase()).join(", "))}</span>`;
    return `<div class="deliv"><span class="tag">${dia(data)}${hora ? " · " + esc(hora) : ""}</span><div class="t"><b>${esc(r.titulo || "Sem título")}</b><div>${etapaTag(e)}${r.pilar ? `<span class="tag blue">${esc(r.pilar)}</span>` : ""}${
      e === "publicada" ? "" : materiais
    }${parada ? `<span class="small muted">${esc(parada)}</span>` : ""}</div></div><button class="mini" data-a="edit" data-c="rascunhos" data-id="${esc(r.id)}">Abrir</button></div>`;
  }
  function producao() {
    const f = filtrados();
    const ordem = f.filter((i) => i.natureza === "pauta").map((i) => i.id);
    const semData = pautas().filter(
      (r) =>
        !dataPlanejada(r) &&
        r.status !== "descartado" &&
        (!ctx.F().edEtapa || etapaDaPauta(r) === ctx.F().edEtapa) &&
        (!ctx.F().edPilar || r.pilar === ctx.F().edPilar),
    );
    const todas = [...ordem.map((id) => get("rascunhos", id)), ...semData].filter((r) => r && match(r));
    const abertas = todas.filter((r) => !["publicada", "cancelada"].includes(etapaDaPauta(r)) || ctx.F().edEtapa);
    const grupos = [...ETAPAS, ...PARADAS]
      .map(([k, nome]) => [nome, abertas.filter((r) => etapaDaPauta(r) === k)])
      .filter(([, l]) => l.length);
    const selecionadas = radar().filter(
      (i) => etapaDaIdeia(i, D.rascunhos) === "selecionada" && !rascunhoDaIdeia(i, D.rascunhos) && noBanco(i),
    );
    const fora = f.filter((i) => i.natureza === "externo");
    const listaExterna = fora.length
      ? `<h3 style="margin:14px 0 2px">Agendamentos externos <span class="muted">${fora.length}</span></h3><p class="small muted">Feitos direto no Zernio, sem post no painel. Nada é criado nem alterado a partir deles.</p><div class="rows">${fora
          .map(
            (i) =>
              `<div class="deliv"><span class="tag">${dia(i.data)} · ${esc(i.hora)}</span><div class="t"><b>${esc(i.titulo)}</b><div class="small muted">Origem: Zernio · id ${esc(i.id)}</div></div></div>`,
          )
          .join("")}</div>`
      : "";
    return `<div class="card" style="margin-bottom:14px"><h2>O que está pendente</h2>${avisoExternos()}${filtros()}${
      grupos
        .map(
          ([nome, l]) =>
            `<h3 style="margin:14px 0 2px">${nome} <span class="muted">${l.length}</span></h3><div class="rows">${l.map(linha).join("")}</div>`,
        )
        .join("") || ctx.empty("Nenhuma pauta pendente com esses filtros.")
    }${listaExterna}${
      selecionadas.length && !ctx.F().edEtapa
        ? `<h3 style="margin:14px 0 2px">Selecionadas, ainda sem rascunho <span class="muted">${selecionadas.length}</span></h3><div class="rows">${selecionadas.map((i) => `<div class="deliv"><span class="tag">${dia(i.dia_sugerido)}</span><div class="t"><b>${esc(i.titulo)}</b></div><button class="mini" data-a="edideia" data-c="${i._c}" data-id="${esc(i.id)}">Abrir</button></div>`).join("")}</div>`
        : ""
    }</div>`;
  }

  /* ---------- banco de ideias ---------- */
  function banco() {
    const c = config();
    const todas = radar()
      .filter(noBanco)
      .filter((i) => i.muse_tipo !== "planejamento")
      .filter(match);
    const l = ordenarBanco(
      todas.filter(
        (i) =>
          (!ctx.F().edPilar || i.pilar === ctx.F().edPilar) &&
          (!ctx.F().edPrio || i.prioridade === ctx.F().edPrio) &&
          (!ctx.F().edEtapa || etapaDaIdeia(i, D.rascunhos) === ctx.F().edEtapa),
      ),
    );
    const cartao = (i) => {
      const e = etapaDaIdeia(i, D.rascunhos),
        r = rascunhoDaIdeia(i, D.rascunhos),
        exp = i.experimento && experimentos().find((x) => x.id === i.experimento);
      return `<article class="card item"><div><span class="tag">${esc(i.codigo || "sem código")}</span>${etapaTag(e)}${i.prioridade ? `<span class="tag ${i.prioridade === "alta" ? "gold" : ""}">prioridade ${esc(i.prioridade)}</span>` : ""}</div><h3>${esc(i.titulo)}</h3><p>${esc(i.resumo)}</p><div class="small muted">${[i.pilar, i.categoria, i.formato, CANAIS[i.canal], i.idioma, i.serie, i.dia_sugerido && "sugerida para " + dia(i.dia_sugerido), exp && "experimento: " + exp.titulo, i.origem_ideia && "origem: " + i.origem_ideia, i.fonte].filter(Boolean).map(esc).join(" · ")}</div><div class="acts">${
        r
          ? `<button class="mini" data-a="edit" data-c="rascunhos" data-id="${esc(r.id)}">Abrir rascunho</button>`
          : e === "cancelada" || e === "adiada"
            ? ""
            : `<button class="mini" data-a="draft" data-c="${i._c}" data-id="${esc(i.id)}">Virar rascunho</button>`
      }<button class="mini" data-a="edideia" data-c="${i._c}" data-id="${esc(i.id)}">Editar</button></div></article>`;
    };
    return `<div class="ed-filtros">${filtro("edEtapa", "Status", [...ETAPAS, ...PARADAS])}${filtro("edPilar", "Pilar", c.pilares)}${filtro("edPrio", "Prioridade", PRIORIDADES)}<button type="button" data-a="edideia">+ Ideia no banco</button><button type="button" data-a="edconfig">Pilares e séries</button></div><p class="muted small">${todas.length} ${todas.length === 1 ? "ideia no banco" : "ideias no banco"}. Sugestões continuam sendo ideias até você transformar em rascunho e aprovar.</p><h2 class="sr">Banco de ideias</h2>${l.length ? `<div class="grid">${l.map(cartao).join("")}</div>` : ctx.empty("Nada no banco com esses filtros.")}`;
  }

  function dialogoIdeia(colecao, id) {
    const i = id ? get(colecao, id) : null;
    const c = config();
    const o = i ?? {};
    const r = i ? rascunhoDaIdeia({ ...i, _c: colecao }, D.rascunhos) : null;
    const etapa = i ? etapaDaIdeia({ ...i, _c: colecao }, D.rascunhos) : "ideia";
    const campo = (nome, rotulo, tipo = "text", classe = "") =>
      `<label class="${classe}">${rotulo}<input name="${nome}" type="${tipo}" value="${esc(o[nome])}"></label>`;
    const lista = (nome, rotulo, itens, vazio = "—") => {
      const tem = !o[nome] || itens.some((x) => (Array.isArray(x) ? x[0] : x) === o[nome]);
      return `<label>${rotulo}<select name="${nome}">${opcoes(tem ? itens : [...itens, o[nome]], o[nome] || "", vazio)}</select></label>`;
    };
    open(`<h2>${i ? "Ideia do banco" : "Nova ideia no banco"}</h2>${o.codigo ? `<div class="small muted">Identificador ${esc([o.codigo, o.tipo_publicacao && "publicação " + o.tipo_publicacao].filter(Boolean).join(" · "))}</div>` : ""}${o.aviso ? `<div class="note" role="status">${esc(o.aviso)}</div>` : ""}${
      i ? `<div>${etapaTag(etapa)}</div>` : ""
    }<form id="edf" class="form">
    <label class="wide">Título<input name="titulo" required value="${esc(o.titulo)}"></label>
    <label class="wide">Descrição<textarea name="resumo" rows="3">${esc(o.resumo)}</textarea></label>
    ${lista("pilar", "Pilar editorial", c.pilares)}${lista("categoria", "Categoria do post", CATS)}${lista("formato", "Formato sugerido", FORMATOS)}${lista("canal", "Canal", Object.entries(CANAIS))}${lista("idioma", "Idioma", IDIOMAS)}${lista("prioridade", "Prioridade", PRIORIDADES)}
    <label>Série<input name="serie" list="eds" value="${esc(o.serie)}"></label><datalist id="eds">${c.series.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>
    ${campo("dia_sugerido", "Data sugerida", "date")}${campo("hora_planejada", "Horário (hipótese)", "time")}
    ${lista(
      "experimento",
      "Experimento",
      experimentos().map((e) => [e.id, e.titulo]),
    )}
    ${campo("objetivo", "Objetivo estratégico", "text", "wide")}${campo("fonte", "Fontes", "text", "wide")}${campo("origem_ideia", "Origem da ideia", "text", "wide")}
    <div class="acts"><button class="primary" type="submit">Salvar</button>${
      i && !r && etapa !== "adiada" && etapa !== "cancelada"
        ? ETAPAS_DA_IDEIA.filter((k) => k !== etapa)
            .map(
              (k) => `<button type="button" data-ed="${k}">${k === "selecionada" ? "Selecionar" : "Voltar para ideia"}</button>`,
            )
            .join("")
        : ""
    }${r ? `<span class="small muted">A etapa segue o rascunho desta ideia.</span>` : ""}</div></form>${i && !r ? parar(etapa) : ""}`);
    $("#edf").onsubmit = async (ev) => {
      ev.preventDefault();
      const f = Object.fromEntries(new FormData(ev.target));
      f.titulo = f.titulo.trim();
      if (!f.titulo) return toast("Dê um título à ideia.");
      const col = i ? colecao : "ideias",
        chave = i ? id : ctx.newId(),
        atual = i ? get(col, id) : { status: "novo", tipo: "mercado", criado: today(), etapa: "ideia" };
      const codigo = atual.codigo || proximoCodigo([...D.ideias, ...D.topicos]);
      if (await save(col, chave, { ...atual, ...f, codigo })) {
        dlg.close();
        toast("Ideia salva");
      }
    };
    const mudar = async (para, extra = {}) => {
      const atual = get(colecao, id);
      const m = mudarEtapa(atual, "ideia", etapaDaIdeia({ ...atual, _c: colecao }, D.rascunhos), {
        para,
        agora: new Date(),
        ...extra,
      });
      if (m.erro) return toast(m.erro);
      if (await save(colecao, id, { ...atual, ...m.patch })) {
        dlg.close();
        toast("Etapa atualizada");
      }
    };
    dlg.querySelectorAll("[data-ed]").forEach((b) => (b.onclick = () => mudar(b.dataset.ed)));
    ligarParar(mudar);
  }

  /* ---------- adiar, cancelar, reativar ---------- */
  function parar(etapa) {
    if (etapa === "publicada" || etapa === "agendada") return "";
    if (etapa === "adiada" || etapa === "cancelada")
      return `<div class="acts"><button type="button" data-parar="reativar">Reativar</button></div>`;
    return `<details class="ed-parar"><summary>Adiar ou cancelar</summary><div class="form"><label class="wide">Motivo<input data-motivo></label><label>Novo dia (só para adiar)<input type="date" data-novodia></label></div><div class="acts"><button type="button" data-parar="adiada">Adiar</button><button type="button" class="danger" data-parar="cancelada">Cancelar pauta</button></div></details>`;
  }
  function ligarParar(mudar) {
    dlg.querySelectorAll("[data-parar]").forEach(
      (b) =>
        (b.onclick = () =>
          mudar(b.dataset.parar, {
            motivo: $("[data-motivo]")?.value,
            data: b.dataset.parar === "adiada" ? $("[data-novodia]")?.value || undefined : undefined,
          })),
    );
  }

  /* ---------- dentro do editor do post ---------- */
  const MIDIAS = ["capa", "gif", "diagramas", "imagens", "didatico", "visual_interno", "imagem_idiomas"];
  /** Um material: Pendente, Pronto ou Não se aplica. Marcar como pronto não é anexar o arquivo. */
  function itemDeMaterial(o, i) {
    const marca = (o.materiais || {})[i.id] || "";
    const opcional = i.situacao === "falta" && !i.obrigatorio;
    const [sinal, cor] = opcional ? ["·", ""] : SITUACAO_MATERIAL[i.situacao];
    const escolhas = i.automatico
      ? [
          ["", i.situacao === "ok" ? "Pronto" : "Pendente"],
          ["na", "Não se aplica"],
        ]
      : [
          ["", "Pendente"],
          ["ok", "Pronto"],
          ["na", "Não se aplica"],
        ];
    const nota = i.automatico
      ? "conferido no texto"
      : MIDIAS.includes(i.id) && marca === "ok" && !o.zernio_midia?.length
        ? "marcado por você, sem arquivo anexado aqui"
        : "";
    return `<li><span class="tag ${cor}" aria-hidden="true">${sinal}</span><label for="mat_${i.id}">${esc(i.nome)}${nota ? ` <small class="muted">${nota}</small>` : ""}</label><select id="mat_${i.id}" data-mat="${i.id}" aria-label="${esc(i.nome)}">${opcoes(escolhas, marca)}</select>${
      marca === "na" && i.obrigatorio
        ? `<input class="ed-exc" data-exc="${i.id}" value="${esc(i.justificativa)}" placeholder="Justificativa da exceção" aria-label="Justificativa: ${esc(i.nome)}">`
        : ""
    }</li>`;
  }
  const doPost = (o) => {
    const k = checklist(o, config().obrigatorios);
    const marcado = (i) => i.obrigatorio || !!(o.materiais || {})[i.id];
    return { k, principais: k.itens.filter(marcado), outros: k.itens.filter((i) => !marcado(i)) };
  };
  /** O que a categoria pede, sempre à vista. */
  function materiais(o) {
    const { k, principais } = doPost(o);
    if (!k.avaliado)
      return '<p class="small muted">Este post já estava agendado ou publicado: os materiais não são cobrados depois.</p>';
    const conta = k.completa
      ? '<span class="tag good">tudo pronto</span>'
      : `<span class="tag warn">faltam ${k.faltam.length}</span>`;
    return `<p>${conta}</p><ul class="ed-mat">${principais.map((i) => itemDeMaterial(o, i)).join("")}</ul>`;
  }
  /** Configurações avançadas. Campos com `name` são salvos junto com o post. */
  function noPost(o) {
    const c = config();
    const e = etapaDaPauta(o);
    const { outros } = doPost(o);
    const emProducao = (ETAPAS_DA_PAUTA.includes(e) || e === "producao") && o.status === "rascunho";
    const esp = o.categoria === "espontânea";
    return `<details class="ed-post"${ctx.aberto.post ? " open" : ""}><summary>Configurações avançadas ${etapaTag(e)}</summary><div class="form">${
      emProducao
        ? `<label>Etapa<select name="etapa">${opcoes(
            ETAPAS_DA_PAUTA.map((x) => [x, nomeDaEtapa(x)]),
            e,
          )}</select></label>`
        : ""
    }<label>Pilar<select name="pilar">${opcoes(c.pilares, o.pilar || "", "—")}</select></label><label>Série<input name="serie" list="eds" value="${esc(o.serie)}"></label><datalist id="eds">${c.series.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>${
      esp
        ? `<label>Subtipo<select name="subtipo">${opcoes(ctx.SUB, o.subtipo || "", "—")}</select></label>`
        : `<label>Episódio nº<input type="number" min="0" step="1" name="episodio" value="${esc(o.episodio)}"></label>`
    }</div>
    ${o.adiado ? `<div class="note">Adiada: ${esc(o.adiado.motivo)}</div>` : ""}${o.cancelamento ? `<div class="note">Cancelada: ${esc(o.cancelamento.motivo)}</div>` : ""}
    ${outros.length ? `<h4>Outros materiais</h4><ul class="ed-mat">${outros.map((i) => itemDeMaterial(o, i)).join("")}</ul>` : ""}${o.criado || o.id ? parar(e) : ""}</details>`;
  }
  /** `gravar` salva o post que está aberto, com os campos já editados. */
  function ligarPost(o, gravar) {
    const det = $(".ed-post");
    if (!det) return;
    det.ontoggle = () => (ctx.aberto.post = det.open);
    dlg
      .querySelectorAll("[data-mat]")
      .forEach((s) => (s.onchange = () => gravar({ materiais: { ...(o.materiais || {}), [s.dataset.mat]: s.value } }, "Salvo")));
    dlg
      .querySelectorAll("[data-exc]")
      .forEach(
        (s) => (s.onchange = () => gravar({ excecoes: { ...(o.excecoes || {}), [s.dataset.exc]: s.value.trim() } }, "Salvo")),
      );
    ligarParar(async (para, extra) => {
      const m = mudarEtapa(o, "pauta", etapaDaPauta(o), { para, agora: new Date(), ...extra });
      if (m.erro) return toast(m.erro);
      await gravar(m.patch, "Etapa atualizada");
    });
  }

  /* ---------- experimentos ---------- */
  const historicos = () => new Map(D.historico.filter((h) => h.versao).map((h) => [h.id, h]));
  function valor(v, indicador) {
    if (indicador === "impressoes" || indicador === "alcance") return fmt(Math.round(v));
    return indicador === "seguidores_por_mil" ? um(v) : pct(v);
  }
  function cartaoExp(e) {
    const r = resultadoDoExperimento(e, D.rascunhos, D.metricas, historicos(), "d7", new Date());
    const nome = INDICADORES.find(([k]) => k === e.indicador)?.[1] ?? e.indicador;
    const grupo = (rotulo, g) =>
      `<tr><td>${rotulo}</td><td class="n">${g.n}</td><td>${g.amostra_suficiente ? valor(g.mediana, e.indicador) : g.n ? "amostra insuficiente" : "indisponível"}</td></tr>`;
    return `<article class="card item ed-exp"><div><span class="tag ${e.status === "em andamento" ? "good" : e.status === "aguardando avaliação" ? "warn" : ""}">${esc(e.status)}</span><span class="tag">${e.inicio ? `${dia(e.inicio)} a ${dia(e.fim)}` : "sem período"}</span></div><h3>${esc(e.titulo)}</h3>${e.hipotese ? `<p><b>Hipótese:</b> ${esc(e.hipotese)}</p>` : '<p class="muted">Hipótese ainda não escrita.</p>'}${
      e.posts.length
        ? `<div class="small muted">${e.posts.length} post(s) associado(s), ${r.medidos} com número em D+7 · ${esc(nome)}, mediana a partir de 5${r.conflitos ? ` · ${r.conflitos} linha(s) de fora por identificação em conflito` : ""}</div><div class="scroll" tabindex="0" role="region" aria-label="Números do experimento"><table><thead><tr><th>Distribuição</th><th class="n">Posts medidos</th><th>Mediana</th></tr></thead><tbody>${grupo("Orgânico", r.organico)}${grupo("Pago", r.pago)}${grupo("Misto", r.misto)}${grupo("Desconhecido", r.desconhecido)}</tbody></table></div>`
        : '<div class="small muted">Nenhum post associado: sem números para mostrar.</div>'
    }${e.resultado ? `<p><b>Resultado observado:</b> ${esc(e.resultado)}</p>` : ""}${e.limitacoes ? `<p class="muted"><b>Limitações:</b> ${esc(e.limitacoes)}</p>` : ""}${e.decisao ? `<p><b>Decisão:</b> ${esc(e.decisao)}</p>` : ""}<div class="acts"><button class="mini" data-a="edexp" data-id="${esc(e.id)}">Editar</button></div></article>`;
  }
  function telaExperimentos() {
    const l = experimentos(),
      c = config(),
      t = today();
    return `<div class="card" style="margin-bottom:14px"><div class="head"><h2>Experimentos</h2><span class="sp"></span><button class="mini" data-a="edexp">+ Experimento</button></div><p class="small muted">Os números mostram o que foi observado. Diferenças de formato, categoria, idade e distribuição impedem dizer que uma coisa causou a outra.</p>${l.length ? `<div class="grid ed-exps">${l.map(cartaoExp).join("")}</div>` : ctx.empty("Nenhum experimento ainda.")}</div>
    <div class="card" style="margin-bottom:14px"><h2>Plano de 2027</h2><p class="small muted">Sugestão revisável. Mudar um tema guarda o anterior.</p><div class="rows">${c.plano
      .map((m) => {
        const tem = l.some((e) => e.id === "plano-" + m.mes);
        return `<div class="deliv"><span class="tag ${m.mes === t.slice(0, 7) ? "gold" : ""}">${MESES[Number(m.mes.slice(5)) - 1]}</span><div class="t"><b>${esc(m.tema)}</b></div><button class="mini" data-a="edplano" data-id="${m.mes}">Revisar</button>${tem ? "" : `<button class="mini" data-a="edexp" data-c="plano" data-id="${m.mes}">Criar experimento</button>`}</div>`;
      })
      .join("")}</div></div>`;
  }

  function dialogoExperimento(id, doPlano) {
    let chave = id,
      o;
    if (doPlano) {
      const m = config().plano.find((x) => x.mes === id);
      const ultimo = new Date(Number(id.slice(0, 4)), Number(id.slice(5)), 0).getDate();
      chave = "plano-" + id;
      o = { titulo: m.tema, variavel: m.tema, inicio: `${id}-01`, fim: `${id}-${ultimo}`, posts: [] };
    } else o = (id && experimentos().find((e) => e.id === id)) || { posts: [] };
    const antigo = chave === ID_DO_ANTIGO;
    const periodo = (r) => {
      const d = dataPlanejada(r);
      return d && o.inicio && d >= o.inicio && d <= o.fim ? 0 : 1;
    };
    const candidatos = pautas()
      .filter((r) => r.status !== "descartado" || o.posts.includes(r.id))
      .sort((a, b) => periodo(a) - periodo(b) || dataPlanejada(b).localeCompare(dataPlanejada(a)));
    const txt = (nome, rotulo, linhas = 0) =>
      `<label class="wide">${rotulo}${linhas ? `<textarea name="${nome}" rows="${linhas}">${esc(o[nome])}</textarea>` : `<input name="${nome}" value="${esc(o[nome])}">`}</label>`;
    open(`<h2>${id && !doPlano ? "Experimento" : "Novo experimento"}</h2><form id="edx" class="form">
    ${txt("titulo", "Título")}${txt("hipotese", "Hipótese", 2)}${txt("justificativa", "Justificativa", 2)}
    <label>Início<input type="date" name="inicio" value="${esc(o.inicio)}"${antigo ? " readonly" : ""}></label><label>Fim<input type="date" name="fim" value="${esc(o.fim)}"${antigo ? " readonly" : ""}></label>
    ${txt("variavel", "Variável investigada")}
    <label>Indicador principal<select name="indicador">${opcoes(INDICADORES, o.indicador || "engajamento_impressoes")}</select></label>
    ${txt("secundarios", "Indicadores secundários")}${txt("criterio_sucesso", "Critério de sucesso planejado", 2)}${txt("inclusao", "Critérios de inclusão", 2)}${txt("exclusao", "Critérios de exclusão", 2)}
    <fieldset class="wide ed-posts"><legend>Posts associados</legend>${candidatos.map((r) => `<label><input type="checkbox" name="post" value="${esc(r.id)}"${o.posts.includes(r.id) ? " checked" : ""}> ${dia(dataPlanejada(r))} · ${esc(r.titulo || "Sem título")}</label>`).join("") || '<span class="muted small">Nenhum post ainda.</span>'}</fieldset>
    ${txt("resultado", "Resultado observado", 2)}${txt("limitacoes", "Limitações", 2)}
    <label>Decisão<select name="decisao">${opcoes(DECISOES, o.decisao || "", "ainda sem decisão")}</select></label>
    <label>Situação<select name="situacao">${opcoes([["cancelado", "cancelado"]], o.situacao || "", "segue pelas datas")}</select></label>
    <div class="acts"><button class="primary" type="submit">Salvar</button></div></form>`);
    $("#edx").onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const d = { ...Object.fromEntries(fd), posts: fd.getAll("post") };
      delete d.post;
      const erros = validarExperimento(d, today());
      if (erros.length) return toast(erros[0]);
      const novo = chave || ctx.newId();
      const atual = D.experimentos.find((e) => e.id === novo) || { criado: today() };
      if (await save("experimentos", novo, { ...atual, ...d, atualizado: new Date().toISOString() })) {
        dlg.close();
        toast("Experimento salvo");
      }
    };
  }

  function dialogoPlano(mes) {
    const atual = config().plano.find((m) => m.mes === mes);
    open(
      `<h2>Tema de ${MESES[Number(mes.slice(5)) - 1].toLowerCase()}</h2><form id="edp" class="form"><label class="wide">Tema<input name="tema" value="${esc(atual.tema)}" required></label><div class="acts"><button class="primary" type="submit">Salvar</button></div></form>`,
    );
    $("#edp").onsubmit = async (ev) => {
      ev.preventDefault();
      const tema = new FormData(ev.target).get("tema");
      if (await save("config", "editorial", revisarPlano(get("config", "editorial"), mes, String(tema), new Date()))) {
        dlg.close();
        toast("Plano atualizado");
      }
    };
  }

  function dialogoConfig() {
    const c = config();
    open(`<h2>Pilares, séries e semana</h2><form id="edc" class="form">
    <label class="wide">Pilares, um por linha<textarea name="pilares" rows="7">${esc(c.pilares.join("\n"))}</textarea></label>
    <label class="wide">Séries, uma por linha<textarea name="series" rows="3">${esc(c.series.join("\n"))}</textarea></label>
    <fieldset class="wide ed-semana"><legend>Semana de referência (não é obrigação de publicar todo dia)</legend>${c.semana
      .map(
        (v) =>
          `<div><b>${DIAS_LONGOS[v.dia]}</b><input name="nome${v.dia}" aria-label="Tema de ${DIAS_LONGOS[v.dia]}" value="${esc(v.nome)}"><input type="time" name="hora${v.dia}" aria-label="Horário de ${DIAS_LONGOS[v.dia]}" value="${esc(v.hora)}"></div>`,
      )
      .join("")}</fieldset>
    <fieldset class="wide"><legend>Materiais obrigatórios por categoria</legend>${CATS.map((cat) => `<details><summary>${esc(cat)}</summary>${MATERIAIS.map(([id, nome]) => `<label class="ed-check"><input type="checkbox" name="ob_${esc(cat)}" value="${id}"${(c.obrigatorios[cat] || []).includes(id) ? " checked" : ""}> ${nome}</label>`).join("")}</details>`).join("")}</fieldset>
    <div class="acts"><button class="primary" type="submit">Salvar</button></div></form>`);
    $("#edc").onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target),
        linhas = (k) =>
          String(fd.get(k))
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean);
      const novo = {
        ...(get("config", "editorial") || {}),
        pilares: linhas("pilares"),
        series: linhas("series"),
        semana: c.semana.map((v) => ({
          dia: v.dia,
          nome: String(fd.get("nome" + v.dia)).trim() || v.nome,
          hora: String(fd.get("hora" + v.dia)),
        })),
        obrigatorios: Object.fromEntries(CATS.map((cat) => [cat, fd.getAll("ob_" + cat)])),
      };
      if (await save("config", "editorial", novo)) {
        dlg.close();
        toast("Configuração salva");
      }
    };
  }

  /** Cliques das telas editoriais. Devolve `true` quando o clique era daqui. */
  /** Só leitura: o painel não muda o que foi agendado fora dele. */
  function dialogoExterno(id) {
    const x = externos().find((i) => i.zernio_id === id);
    if (!x) return;
    open(
      `<h2>Agendamento externo</h2><p><b>${esc(x.trecho || "Sem texto")}</b></p><div class="rows"><div><div class="t">Data e horário: ${br(x.data)} às ${esc(x.hora)}</div></div><div><div class="t">Origem: Zernio, feito fora do painel</div></div><div><div class="t">Identificador: ${esc(x.zernio_id)}</div></div></div><p class="small muted">Nada é criado nem alterado a partir deste registro.</p><div class="acts"><button type="button" data-x>Fechar</button></div>`,
    );
  }
  function clique(a, c, id) {
    if (a === "edano") {
      ano = Number(id);
      render();
    } else if (a === "edideia") dialogoIdeia(c || "ideias", id);
    else if (a === "edexp") dialogoExperimento(id, c === "plano");
    else if (a === "edplano") dialogoPlano(id);
    else if (a === "edconfig") dialogoConfig();
    else if (a === "edabrir") {
      if (c === "rascunhos") ctx.edit(c, id);
      else if (c === "experimentos") dialogoExperimento(id.split("#")[0]);
      else if (c === "projeto5k") ctx.ir5k();
      else if (c === "zernio") dialogoExterno(id);
      else dialogoIdeia(c, id);
    } else return false;
    return true;
  }

  return {
    anual,
    producao,
    banco,
    experimentos: telaExperimentos,
    extras,
    noPost,
    materiais,
    externos,
    ligarPost,
    clique,
    config,
    quantasNoBanco: () => radar().filter((i) => noBanco(i) && i.muse_tipo !== "planejamento").length,
    faltam: (r) => checklist(r, config().obrigatorios).faltam,
    herdar: (x) =>
      Object.fromEntries(["pilar", "serie", "dia_sugerido", "hora_planejada"].filter((k) => x[k]).map((k) => [k, x[k]])),
    /** Liga o rascunho novo ao experimento que a ideia já apontava. */
    async associar(ideia, rascunhoId) {
      const e = ideia.experimento && experimentos().find((x) => x.id === ideia.experimento);
      if (!e || e.posts.includes(rascunhoId)) return;
      const atual = D.experimentos.find((x) => x.id === e.id) || {};
      await save("experimentos", e.id, {
        ...atual,
        titulo: e.titulo,
        inicio: e.inicio,
        fim: e.fim,
        posts: [...e.posts, rascunhoId],
      });
    },
  };
}
