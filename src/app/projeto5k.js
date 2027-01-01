/** Tela do Projeto 5K. As contas estão em src/core/projeto5k.ts; aqui só se desenha. */
import { diasEntre } from "../core/datas";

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
const SITUACAO = {
  "meta atingida": ["✓", "good"],
  "meta não atingida": ["✕", "bad"],
  "em andamento": ["…", ""],
  "sem fechamento": ["?", "warn"],
  "sem dado": ["—", "warn"],
  futuro: ["·", ""],
};
const ORIGEM = { oficial: "oficial (Zernio)", manual: "manual" };

const um = (v) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function tela5k(d, { esc, br, fmt, pct, projeto, sintetico }) {
  const dia = (s) => br(s).slice(0, 5);
  const sinal = (n) => (n > 0 ? "+" : "") + fmt(n);
  const nd = '<span class="p5k-nd">indisponível</span>';
  const ou = (v, f) => (v === null ? nd : f(v));
  const cartao = (rotulo, valor, nota = "") =>
    `<div class="card kpi"><span>${rotulo}</span><b>${valor}</b><div class="delta">${nota}</div></div>`;
  const a = d.atual;

  const avisos = [];
  if (sintetico) avisos.push("Dados sintéticos, inventados para demonstração.");
  if (!a) avisos.push("Nenhuma leitura de seguidores desde 29/12. Use “Atualizar do Zernio” ou anote o total.");
  else if (a.origem === "manual") avisos.push("Não há leitura oficial do Zernio; os números abaixo vêm de registro manual.");
  if (d.desatualizado) avisos.push(`Última leitura oficial há ${d.defasagem} dias. Atualize do Zernio.`);
  if (d.manualRecente)
    avisos.push(
      `Há um registro manual mais novo: ${fmt(d.manualRecente.total)} em ${dia(d.manualRecente.data)}. Não entra nas contas.`,
    );

  const obs = d.observado;
  const indicadores =
    cartao(
      "Seguidores atuais",
      ou(a, (x) => fmt(x.total)),
      a ? `${ORIGEM[a.origem]} · ${dia(a.data)}` : "",
    ) +
    cartao(
      "Crescimento desde a baseline",
      ou(d.crescimento, sinal),
      `baseline ${fmt(projeto.baseline)} em ${dia(projeto.baselineData)}`,
    ) +
    cartao("Crescimento no mês", ou(d.noMes, sinal), MESES[d.mesAtual - 1]) +
    cartao("Seguidores restantes", ou(d.restantes, fmt), `para chegar a ${fmt(projeto.meta)}`) +
    cartao("Dias restantes", fmt(d.diasRestantes), d.fase === "encerrado" ? "projeto encerrado" : `até ${br(projeto.fim)}`) +
    cartao(
      "Ritmo necessário por dia",
      ou(d.necessarioPorDia, um),
      d.necessarioPorSemana === null ? "" : `${um(d.necessarioPorSemana)} por semana`,
    ) +
    cartao(
      "Ritmo observado por dia",
      obs ? um(obs.porDia) : nd,
      obs ? `janela de ${obs.dias} dias · ${um(obs.porDia * 7)} por semana` : "dados insuficientes",
    ) +
    cartao(
      "Meta do mês",
      fmt(d.metaDoMes),
      d.distanciaDaMeta === null
        ? MESES[d.mesAtual - 1]
        : d.distanciaDaMeta >= 0
          ? `${fmt(d.distanciaDaMeta)} acima da meta`
          : `faltam ${fmt(-d.distanciaDaMeta)}`,
    );

  const barra = (rotulo, v, nota) =>
    `<div class="p5k-prog"><div><b>${rotulo}</b> <span>${v === null ? nd : pct(v)}</span></div><div class="p5k-trilho" role="img" aria-label="${rotulo}: ${v === null ? "indisponível" : pct(v)}"><i style="width:${v === null ? 0 : Math.max(0, Math.min(1, v)) * 100}%"></i></div><div class="small muted">${nota}</div></div>`;

  const ritmo = [
    ["Necessário", d.necessarioPorDia, "p5k-plano"],
    ["Observado", obs ? obs.porDia : null, ""],
  ];
  const maiorRitmo = Math.max(1, ...ritmo.map((r) => Math.abs(r[1] ?? 0)));

  const janelas = d.janelas
    .map((j, i) => {
      const n = [7, 14, 30][i];
      return j
        ? `<tr><td>${n} dias</td><td>${dia(j.de.data)} a ${dia(j.ate.data)}</td><td class="n">${um(j.porDia)}</td><td class="n">${fmt(j.noFim)}</td><td>${a.total >= projeto.meta ? "meta atingida" : j.alcanca ? br(j.alcanca) : "não alcança neste ritmo"}</td></tr>`
        : `<tr><td>${n} dias</td><td colspan="4" class="muted">${d.fase === "encerrado" ? "projeto encerrado" : "dados insuficientes"}</td></tr>`;
    })
    .join("");

  const ganhos = d.meses.flatMap((x) => [Math.abs(x.planejado), Math.abs(x.crescimento ?? 0)]);
  const maiorGanho = Math.max(1, ...ganhos);
  const porMes = d.meses
    .map(
      (x) =>
        `<li><span>${MESES[x.mes - 1].slice(0, 3)}</span><div><i class="p5k-plano" style="width:${(Math.abs(x.planejado) / maiorGanho) * 100}%"></i><i class="${x.crescimento < 0 ? "p5k-queda" : ""}" style="width:${(Math.abs(x.crescimento ?? 0) / maiorGanho) * 100}%"></i></div><small>plano ${sinal(x.planejado)} · real ${x.crescimento === null ? "—" : sinal(x.crescimento)}</small></li>`,
    )
    .join("");

  const marcos = d.marcos
    .map(
      (x) =>
        `<li class="card${x.em ? " p5k-ok" : ""}"><span class="small muted">${x.trimestre}º trimestre · até ${dia(x.prazo)}</span><b>${fmt(x.meta)}</b><span class="tag ${x.em ? "good" : x.situacao === "a caminho" ? "" : "warn"}">${x.em ? `✓ atingido em ${dia(x.em)}` : x.situacao === "a caminho" ? "… a caminho" : "? não confirmado"}</span></li>`,
    )
    .join("");

  const tabela = d.meses
    .map((x) => {
      const [sinalzinho, cor] = SITUACAO[x.situacao];
      const l = x.leitura;
      return `<tr><td>${MESES[x.mes - 1]}</td><td class="n">${fmt(x.meta)}</td><td class="n">${l ? `${fmt(l.total)} <span class="small muted">${l.origem} ${dia(l.data)}</span>` : "—"}</td><td class="n">${x.diferenca === null ? "—" : sinal(x.diferenca)}</td><td class="n">${x.crescimento === null ? "—" : sinal(x.crescimento)}</td><td><span class="tag ${cor}">${sinalzinho} ${x.situacao}</span></td></tr>`;
    })
    .join("");

  return `<section class="p5k" aria-label="Projeto 5K">
  <div class="p5k-topo"><h2>Projeto 5K</h2><span>de ${fmt(projeto.baseline)} a ${fmt(projeto.meta)} seguidores em 2027</span></div>
  ${avisos.map((t) => `<div class="note">${esc(t)}</div>`).join("")}
  <div class="kpis">${indicadores}</div>
  <div class="card p5k-progs">${barra("Progresso até 5.000", d.progressoTotal, "do total de seguidores da meta")}${barra("Crescimento já conquistado", d.progressoIncremental, `do caminho de ${fmt(projeto.baseline)} até ${fmt(projeto.meta)}`)}</div>
  <div class="card"><h2>Seguidores reais e curva planejada</h2><div class="p5k-legenda"><span><i class="p5k-l-real"></i>Real (linha cheia, ponto redondo)</span><span><i class="p5k-l-manual"></i>Registro manual (quadrado)</span><span><i class="p5k-l-plano"></i>Meta (tracejada)</span></div><div class="scroll" tabindex="0" role="region" aria-label="Gráfico de seguidores">${grafico(d, projeto, { fmt, br })}</div><div class="small muted">Lacunas de mais de 14 dias ficam sem linha. Meses futuros mostram só a meta.</div></div>
  <div class="cols">
   <div class="card"><h2>Crescimento líquido por mês</h2><div class="p5k-legenda"><span><i class="p5k-l-plano"></i>Planejado</span><span><i class="p5k-l-real"></i>Real</span></div><ul class="p5k-barras">${porMes}</ul></div>
   <div><div class="card"><h2>Ritmo por dia: necessário e observado</h2><ul class="p5k-barras">${ritmo
     .map(
       ([r, v, c]) =>
         `<li><span>${r}</span><div><i class="${v < 0 ? "p5k-queda" : c}" style="width:${(Math.abs(v ?? 0) / maiorRitmo) * 100}%"></i></div><small>${v === null ? "indisponível" : um(v)}</small></li>`,
     )
     .join("")}</ul></div>
   <div class="card"><h2>Projeções</h2><div class="small muted">Estimativas: repetem o ritmo da janela até 31/12. Não são garantia.</div><div class="scroll" tabindex="0" role="region" aria-label="Projeções"><table><thead><tr><th>Janela</th><th>Leituras usadas</th><th class="n">Por dia</th><th class="n">Em 31/12</th><th>Chega a 5.000</th></tr></thead><tbody>${janelas}</tbody></table></div></div></div>
  </div>
  <h2>Marcos trimestrais</h2><ul class="p5k-marcos">${marcos}</ul>
  <div class="card scroll" tabindex="0" role="region" aria-label="Mês a mês"><h2>Mês a mês</h2><table><thead><tr><th>Mês</th><th class="n">Meta acumulada</th><th class="n">Resultado</th><th class="n">Diferença</th><th class="n">Crescimento</th><th>Situação</th></tr></thead><tbody>${tabela}</tbody></table></div>
  <div class="small muted">Última atualização oficial: ${d.oficial ? `${br(d.oficial.data)} (${!d.defasagem ? "hoje" : d.defasagem === 1 ? "ontem" : `há ${d.defasagem} dias`})` : "nenhuma ainda"}. Metas na versão ${projeto.versoes.at(-1).versao}.</div>
 </section>`;
}

function grafico(d, p, { fmt, br }) {
  const W = 720,
    H = 260,
    E = 48,
    B = 24;
  const dias = diasEntre(p.baselineData, p.fim);
  const plano = [
    [p.baselineData, p.baseline],
    ...d.meses.map((x) => [
      `${p.fim.slice(0, 4)}-${String(x.mes).padStart(2, "0")}-${new Date(+p.fim.slice(0, 4), x.mes, 0).getDate()}`,
      x.meta,
    ]),
  ];
  const topo = Math.max(...plano.map((x) => x[1]), ...d.leituras.map((l) => l.total));
  const X = (s) => E + (diasEntre(p.baselineData, s) * (W - E - 10)) / dias,
    Y = (n) => H - B - (n * (H - B - 10)) / topo;
  const ponto = (s, n) => `${X(s).toFixed(1)} ${Y(n).toFixed(1)}`;
  const grade = [0, 1000, 2000, 3000, 4000, 5000]
    .map(
      (n) =>
        `<line x1="${E}" x2="${W - 10}" y1="${Y(n)}" y2="${Y(n)}" class="p5k-grade"/><text x="${E - 6}" y="${Y(n) + 4}" text-anchor="end">${fmt(n)}</text>`,
    )
    .join("");
  const eixo = [1, 3, 5, 7, 9, 11]
    .map(
      (m) =>
        `<text x="${X(`${p.inicio.slice(0, 4)}-${String(m).padStart(2, "0")}-01`)}" y="${H - 6}">${MESES[m - 1].slice(0, 3)}</text>`,
    )
    .join("");
  let real = "";
  d.leituras.forEach((l, i) => {
    const ant = d.leituras[i - 1];
    real += (ant && diasEntre(ant.data, l.data) <= 14 ? "L" : "M") + ponto(l.data, l.total);
  });
  const muitos = d.leituras.length > 60;
  const marcas = d.leituras
    .filter((l, i) => !muitos || l.origem === "manual" || i === d.leituras.length - 1)
    .map((l) => {
      const dica = `data-tip="${br(l.data)}: ${fmt(l.total)} seguidores"`;
      return l.origem === "manual"
        ? `<rect x="${X(l.data) - 4}" y="${Y(l.total) - 4}" width="8" height="8" class="p5k-manual" ${dica}/>`
        : `<circle cx="${X(l.data)}" cy="${Y(l.total)}" r="4" class="p5k-real" tabindex="0" ${dica}/>`;
    })
    .join("");
  const resumo = d.atual
    ? `Gráfico de seguidores: ${fmt(d.atual.total)} agora, meta do mês ${fmt(d.metaDoMes)}. A tabela mês a mês traz os mesmos números.`
    : "Gráfico da curva de metas, ainda sem leituras.";
  return `<svg class="p5k-graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="${resumo}">${grade}${eixo}<path d="${plano.map((x, i) => (i ? "L" : "M") + ponto(x[0], x[1])).join("")}" class="p5k-linha-plano"/><path d="${real}" class="p5k-linha-real"/>${marcas}</svg>`;
}
