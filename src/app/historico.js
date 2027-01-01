/** Aba “Comparar” das métricas. As contas estão em src/core/historico.ts; aqui só se desenha. */
import {
  AMOSTRA_MINIMA,
  DIAS_DE_INSISTENCIA,
  DIAS_DE_SERIE,
  MARCOS,
  anuncio,
  comoPublicacao,
  comparar,
  distribuicao,
  indicadores,
  horasAteFimDeD1,
  medianas,
  pertoDaVirada,
  resumoParaAnalise,
  serieVigente,
  situacaoDoMarco,
  vigente,
  acumulado,
} from "../core/historico";

const CORTES = [...MARCOS.map((m) => [m.tipo, m.nome]), ["acumulado", "Acumulado"]];
const DISTRIBUICAO = {
  organico: ["○", "orgânico"],
  pago: ["$", "pago"],
  misto: ["◐", "misto"],
  desconhecido: ["?", "desconhecido"],
};
const SITUACAO = {
  disponivel: ["✓", "disponível", "good"],
  parcial: ["◐", "dados parciais", "warn"],
  pendente: ["…", "pendente", ""],
  a_coletar: ["↻", "a coletar", "warn"],
  sem_cobertura: ["—", "sem cobertura histórica", ""],
  erro: ["!", "erro de coleta", "bad"],
};
const NOMES = {
  impressoes: "Impressões",
  alcance: "Alcance",
  seguidores_atribuidos: "Seguidores atribuídos",
  reacoes: "Reações",
  comentarios: "Comentários",
  compartilhamentos: "Compartilhamentos",
  salvamentos: "Salvamentos",
  envios: "Envios",
  cliques: "Cliques no link",
  visitas_perfil: "Visitas ao perfil",
};
const ORDENS = [
  ["data", "Data"],
  ["impressoes", "Impressões"],
  ["interacoes", "Interações"],
  ["engajamento_impressoes", "Engajamento por impressão"],
  ["engajamento_alcance", "Engajamento por alcance"],
  ["taxa_salvamentos", "Salvamentos por impressão"],
  ["taxa_compartilhamentos", "Compartilhamentos por impressão"],
  ["ctr", "Cliques por impressão"],
  ["seguidores_por_mil", "Seguidores por mil impressões"],
  ["visitas_por_mil", "Visitas por mil impressões"],
];

export function filtroDe(F) {
  return {
    corte: F.h_corte || "d7",
    filtro: {
      de: F.h_de,
      ate: F.h_ate,
      categoria: F.h_categoria,
      formato: F.h_formato,
      distribuicao: Object.keys(DISTRIBUICAO).find((k) => DISTRIBUICAO[k][1] === F.h_dist),
    },
    ordem: ORDENS.find((o) => o[1] === F.h_ordem)?.[0] || "data",
  };
}

export const resumoDaTela = (linhas, historicos, F, agora) => {
  const { corte, filtro } = filtroDe(F);
  return resumoParaAnalise(linhas, historicos, corte, filtro, agora);
};

export function telaHistorico({ linhas, historicos, F, coleta, ocupado, agora, sel, uniq, esc, br, fmt, pct, link, vazio }) {
  const { corte, filtro, ordem } = filtroDe(F);
  const falhas = coleta?.falhas || {};
  const nd = '<span class="p5k-nd">—</span>';
  const num = (v) => (v === null || v === undefined ? nd : fmt(v));
  const taxa = (v) => (v === null ? nd : pct(v));
  const um = (v) => (v === null ? nd : v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }));
  const rolavel = (rotulo, corpo) => `<div class="scroll" tabindex="0" role="region" aria-label="${rotulo}">${corpo}</div>`;
  const selo = (d) => `<span class="tag">${DISTRIBUICAO[d][0]} ${DISTRIBUICAO[d][1]}</span>`;
  const estado = (s) => `<span class="tag ${SITUACAO[s][2]}">${SITUACAO[s][0]} ${SITUACAO[s][1]}</span>`;
  const titulo = (l) => esc(l.titulo || "Post sem título");

  const c = comparar(linhas, historicos, corte, filtro, agora, falhas);
  const nomeCorte = CORTES.find((x) => x[0] === corte)[1];
  const valor = (i) =>
    ordem === "data"
      ? i.linha.data + (i.linha.hora || "")
      : i.metricas
        ? ordem === "impressoes"
          ? i.metricas.impressoes
          : indicadores(i.metricas)[ordem]
        : null;
  const itens = [...c.itens].sort((a, b) => {
    const x = valor(a),
      y = valor(b);
    // o que não tem número vai para o fim, sem virar zero
    return x === y ? 0 : x === null ? 1 : y === null ? -1 : x < y ? 1 : -1;
  });

  const barras = (dados) => {
    const maior = Math.max(1, ...dados.map((d) => d[1] ?? 0));
    return dados.length
      ? `<ul class="p5k-barras">${dados
          .map(
            ([r, v, n]) =>
              `<li><span>${r}</span><div><i style="width:${((v ?? 0) / maior) * 100}%"></i></div><small>${v === null ? "indisponível" : fmt(Math.round(v))}${n ? ` · ${n}` : ""}</small></li>`,
          )
          .join("")}</ul>`
      : vazio("Sem números nesta idade para os filtros escolhidos.");
  };
  const medidos = c.itens.filter((i) => i.metricas);
  const porData = [...medidos].sort((a, b) => a.linha.data.localeCompare(b.linha.data)).slice(-20);
  const evolucao = (campo) =>
    barras(
      porData.map((i) => [
        `${br(i.linha.data).slice(0, 5)} ${DISTRIBUICAO[i.distribuicao][0]}`,
        campo === "impressoes" ? i.metricas.impressoes : indicadores(i.metricas).interacoes,
      ]),
    );
  // uma distribuição por vez: anúncio, misto e desconhecido nunca se somam ao orgânico
  const porGrupo = (campo) => {
    const blocos = ["organico", "misto", "desconhecido"]
      .map((d) => {
        const grupos = medianas(
          medidos.filter((i) => i.distribuicao === d),
          campo,
        );
        if (!grupos.length) return "";
        const itens = grupos
          .map((g) => {
            const e = g.impressoes;
            return `<li><span>${esc(g.nome)}</span> <b>${e.amostra_suficiente ? fmt(Math.round(e.mediana)) : "amostra insuficiente"}</b> <span class="small muted">${e.n} valor(es) em ${g.posts_medidos} post(s)</span></li>`;
          })
          .join("");
        return `<h3 class="small">${selo(d)}${d === "organico" ? "" : " não é evidência de desempenho orgânico"}</h3><ul class="small">${itens}</ul>`;
      })
      .join("");
    return blocos
      ? `${blocos}<div class="small muted">Mediana a partir de ${AMOSTRA_MINIMA} valores. Posts de anúncio ficam de fora.</div>`
      : vazio("Sem números nesta idade para os filtros escolhidos.");
  };
  const porDistribuicao = barras(
    Object.entries(DISTRIBUICAO).map(([k, [s, n]]) => [`${s} ${n}`, c.itens.filter((i) => i.distribuicao === k).length]),
  );

  const cobertura = MARCOS.map((m) => {
    const conta = {};
    for (const i of c.itens) {
      const s = situacaoDoMarco(comoPublicacao(i.linha), historicos.get(i.linha.id), m.tipo, agora, falhas[i.linha.id]);
      conta[s] = (conta[s] || 0) + 1;
    }
    return `<tr><th scope="row">${m.nome}</th>${Object.keys(SITUACAO)
      .map((s) => `<td class="n">${conta[s] || 0}</td>`)
      .join("")}</tr>`;
  }).join("");

  const tabela = itens
    .map((i) => {
      const m = i.metricas,
        x = m && indicadores(m);
      return `<tr><td>${br(i.linha.data)}</td><td><button class="mini" data-a="hpost" data-id="${esc(i.linha.id)}" aria-expanded="${F.h_post === i.linha.id}">${titulo(i.linha)}</button> ${selo(i.distribuicao)}${pertoDaVirada(i.linha.hora) ? ' <span class="tag warn">perto da virada do dia</span>' : ""}</td><td>${estado(i.situacao)}</td><td class="n">${num(m?.impressoes)}</td><td class="n">${num(x ? x.interacoes : null)}</td><td class="n">${taxa(x ? x.engajamento_impressoes : null)}</td><td class="n">${taxa(x ? x.engajamento_alcance : null)}</td><td class="n">${um(x ? x.seguidores_por_mil : null)}</td></tr>`;
    })
    .join("");

  const sintetico = [...historicos.values()].some((h) => h.sintetico);

  return `<section class="p5k" aria-label="Comparação de posts">
  ${sintetico ? '<div class="note">Dados sintéticos, inventados para demonstração.</div>' : ""}
  <div class="head"><select data-f="h_corte" aria-label="Idade do post">${CORTES.map(([k, n]) => `<option value="${k}"${k === corte ? " selected" : ""}>${n}</option>`).join("")}</select><label class="small">De <input type="date" data-f="h_de" value="${F.h_de || ""}"></label><label class="small">Até <input type="date" data-f="h_ate" value="${F.h_ate || ""}"></label>${sel("h_categoria", "Categoria", uniq(linhas, "categoria"))}${sel("h_formato", "Formato", uniq(linhas, "formato"))}${sel(
    "h_dist",
    "Distribuição",
    Object.values(DISTRIBUICAO).map((d) => d[1]),
  )}<select data-f="h_ordem" aria-label="Ordenar por">${ORDENS.map(([k, n]) => `<option value="${n}"${k === ordem ? " selected" : ""}>Ordenar por: ${n}</option>`).join("")}</select><button data-a="hresumo">Baixar resumo</button></div>
  <div class="note">${c.medidos} de ${c.elegiveis} post(s) elegível(is) têm número em ${nomeCorte}. D+1 é o total do dia seguinte à publicação, não 24 horas exatas. O Zernio não informa o fuso das datas; aqui elas são tratadas como UTC. Envios não vêm do Zernio.</div>
  <div class="note">Um número que não aparece é procurado sozinho por ${DIAS_DE_INSISTENCIA} dias e mais uma vez após ${DIAS_DE_SERIE} dias. Depois disso, abra o post e use “Reconsultar no Zernio”.</div>
  ${coleta?.bloqueio ? `<div class="note" role="alert">Histórico bloqueado: ${esc(coleta.bloqueio)}.</div>` : ""}
  ${F.h_post ? detalhe(F.h_post) : ""}
  <div class="card scroll" tabindex="0" role="region" aria-label="Posts na mesma idade"><h2>Posts em ${nomeCorte}</h2>${
    itens.length
      ? `<table><thead><tr><th>Data</th><th>Post</th><th>Situação</th><th class="n">Impressões</th><th class="n">Interações</th><th class="n">Engaj./impr.</th><th class="n">Engaj./alcance</th><th class="n">Seguid./mil</th></tr></thead><tbody>${tabela}</tbody></table>`
      : vazio("Nenhum post nos filtros.")
  }</div>
  <div class="cols">
   <div class="card"><h2>Impressões em ${nomeCorte}, por data</h2>${evolucao("impressoes")}</div>
   <div class="card"><h2>Interações em ${nomeCorte}, por data</h2>${evolucao("interacoes")}</div>
   <div class="card"><h2>Mediana de impressões por formato</h2>${porGrupo("formato")}</div>
   <div class="card"><h2>Mediana de impressões por categoria</h2>${porGrupo("categoria")}</div>
   <div class="card"><h2>Posts por distribuição</h2>${porDistribuicao}</div>
   <div class="card"><h2>Cobertura dos snapshots</h2>${rolavel(
     "Cobertura",
     `<table><thead><tr><th>Idade</th>${Object.values(SITUACAO)
       .map((s) => `<th class="n">${s[0]} ${s[1]}</th>`)
       .join("")}</tr></thead><tbody>${cobertura}</tbody></table>`,
   )}</div>
  </div>
  <div class="small muted">${coletaTexto()}</div>
 </section>`;

  function coletaTexto() {
    if (!coleta?.quando) return "Histórico ainda não coletado. Use “Atualizar do Zernio”.";
    const n = Object.keys(falhas).length;
    return `Última coleta do histórico em ${br(coleta.quando.slice(0, 10))}: ${coleta.gravados} gravado(s), ${n} com erro, ${coleta.restantes} na fila.`;
  }

  function detalhe(id) {
    const linha = linhas.find((l) => l.id === id);
    if (!linha) return "";
    const h = historicos.get(id);
    const colunas = [["Acumulado", acumulado(linha)], ...MARCOS.map((m) => [m.nome, vigente(h, m.tipo)?.metricas ?? null])];
    const linhasMetricas = Object.entries(NOMES)
      .map(
        ([k, n]) => `<tr><th scope="row">${n}</th>${colunas.map(([, m]) => `<td class="n">${num(m?.[k])}</td>`).join("")}</tr>`,
      )
      .join("");
    const origem = MARCOS.map((m) => {
      const s = vigente(h, m.tipo);
      const situacao = situacaoDoMarco(comoPublicacao(linha), h, m.tipo, agora, falhas[id]);
      return `<li><b>${m.nome}</b> ${estado(situacao)}${s ? ` <span class="small muted">dia ${br(s.referencia)}, lido em ${br(s.lido_em.slice(0, 10))}, ${esc(s.api)}${s.revisado ? `, revisado em ${br(s.revisado_em.slice(0, 10))}; original: ${s.original.metricas.impressoes === null ? "sem impressões" : `${fmt(s.original.metricas.impressoes)} impressões`}, lido em ${br(s.original.lido_em.slice(0, 10))}, ${esc(s.original.api)}` : ""}</span>` : ""}</li>`;
    }).join("");
    const serie = serieVigente(h);
    const ad = anuncio(linha);
    const declarado = ["pago", "misto"].includes(distribuicao(linha));
    const horas = horasAteFimDeD1(linha.hora);
    const blocoAnuncio = ad
      ? `<div class="small">Anúncio (relatório de anúncios): ${num(ad.impressoes)} impressões, ${num(ad.cliques)} cliques, CTR ${taxa(ad.ctr)}${ad.custo_por_clique === null ? "" : `, custo por clique pago: R$ ${um(ad.custo_por_clique)}`}</div>`
      : declarado
        ? '<div class="small">Sem dados suficientes do anúncio. Os números abaixo são o total do post, não do anúncio.</div>'
        : "";
    return `<div class="card"><div class="head"><h2>${titulo(linha)}</h2><span class="sp"></span>${link(linha.url, "abrir no LinkedIn")} <button class="mini" data-a="hre" data-id="${esc(id)}"${ocupado ? " disabled" : ""}>Reconsultar no Zernio</button> <button class="mini" data-a="edit" data-c="metricas" data-id="${esc(id)}">Editar</button> <button class="mini" data-a="hpost" data-id="">Fechar</button></div>
     <div>${selo(distribuicao(linha))}${linha.impulso_inicio ? ` <span class="small">impulsionado de ${br(linha.impulso_inicio)}${linha.impulso_fim ? ` a ${br(linha.impulso_fim)}` : ""}</span>` : ""}</div>
     ${blocoAnuncio}
     <div class="small muted">${pertoDaVirada(linha.hora) ? `Publicado às ${esc(linha.hora)}, perto da virada do dia. ` : ""}${horas === null ? "Sem hora registrada." : `Se as datas forem UTC, D+1 cobre no máximo cerca de ${horas} h após a publicação.`}</div>
     ${rolavel("Métricas por idade", `<table><thead><tr><th>Métrica</th>${colunas.map(([n]) => `<th class="n">${n}</th>`).join("")}</tr></thead><tbody>${linhasMetricas}</tbody></table>`)}
     <ul class="small">${origem}</ul>
     <h2>Impressões dia a dia (total acumulado)</h2>${serie.length ? barras(serie.map((d) => [br(d.dia).slice(0, 5), d.valores[0], d.revisado ? `revisado, original ${d.original[0] ?? "ausente"}` : ""])) : vazio("Sem série diária guardada para este post.")}</div>`;
  }
}
