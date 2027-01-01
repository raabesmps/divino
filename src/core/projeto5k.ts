/**
 * Projeto 5K: metas, ritmo e projeções dos seguidores no LinkedIn.
 * Tudo é determinístico. Ausência é `null`, nunca zero, e nada é estimado para preencher lacunas.
 */
import { diasEntre, ehData, somarDias } from "./datas";

export interface Versao {
  versao: number;
  /** A partir de que dia as metas desta versão valem. */
  de: string;
  motivo: string;
  /** Meta acumulada no fim de cada mês, de janeiro a dezembro. */
  curva: number[];
}

export interface Projeto {
  baseline: number;
  baselineData: string;
  inicio: string;
  fim: string;
  meta: number;
  fuso: string;
  fonte: string;
  versoes: Versao[];
}

/** Configuração oficial. A versão 1 é o planejamento original e nunca é alterada. */
export const PROJETO_INICIAL: Projeto = {
  baseline: 585,
  baselineData: "2026-12-29",
  inicio: "2027-01-01",
  fim: "2027-12-31",
  meta: 5000,
  fuso: "America/Sao_Paulo",
  fonte: "zernio",
  versoes: [
    {
      versao: 1,
      de: "2027-01-01",
      motivo: "planejamento original",
      curva: [800, 1050, 1350, 1650, 2000, 2350, 2750, 3150, 3600, 4050, 4500, 5000],
    },
  ],
};

/** Dias sem leitura oficial a partir dos quais o dado é tratado como desatualizado. */
export const DIAS_DE_DEFASAGEM = 7;
export const JANELAS = [7, 14, 30] as const;

type Obj = Record<string, any>;

/** O que gravar na primeira vez. Havendo qualquer configuração salva, não grava nada. */
export const semearProjeto = (salvo: unknown): Projeto | null => (salvo ? null : structuredClone(PROJETO_INICIAL));

const curvaValida = (c: unknown) => Array.isArray(c) && c.length === 12 && c.every((n) => Number.isFinite(n) && n > 0);

/** Lê a configuração salva. O que faltar ou vier inválido usa o oficial, sem regravar. */
export function lerProjeto(salvo?: Obj | null): Projeto {
  const p = structuredClone(PROJETO_INICIAL);
  if (!salvo) return p;
  for (const k of ["baseline", "meta"] as const) if (Number.isFinite(salvo[k]) && salvo[k] > 0) p[k] = salvo[k];
  for (const k of ["baselineData", "inicio", "fim"] as const) if (ehData(salvo[k])) p[k] = salvo[k];
  const versoes = Array.isArray(salvo.versoes) ? salvo.versoes.filter((v: Obj) => v && ehData(v.de) && curvaValida(v.curva)) : [];
  if (versoes.length) p.versoes = [...versoes].sort((a, b) => a.versao - b.versao);
  return p;
}

/** Acrescenta uma revisão (trimestral) sem apagar as anteriores. */
export function revisarMetas(p: Projeto, de: string, curva: number[], motivo: string): Projeto {
  if (!ehData(de) || !curvaValida(curva)) throw new Error("revisão inválida");
  const versao = Math.max(...p.versoes.map((v) => v.versao)) + 1;
  return { ...p, versoes: [...p.versoes, { versao, de, motivo, curva: [...curva] }] };
}

const fimDoMes = (ano: number, mes: number) =>
  `${ano}-${String(mes).padStart(2, "0")}-${String(new Date(ano, mes, 0).getDate()).padStart(2, "0")}`;

/** Meta do mês (1 a 12) pela versão que já valia até o fim dele. */
export function metaDoMes(p: Projeto, mes: number) {
  const fim = fimDoMes(Number(p.inicio.slice(0, 4)), mes);
  const v = p.versoes.filter((x) => x.de <= fim).at(-1) || p.versoes[0]!;
  return v.curva[mes - 1]!;
}

export const hojeNoFuso = (agora: Date, fuso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);

export interface Leitura {
  data: string;
  total: number;
  origem: "oficial" | "manual";
}

/** Registros válidos de seguidores, um por dia. O oficial vence o manual no mesmo dia. */
export function lerLeituras(docs: Obj[], p: Projeto, hoje: string): Leitura[] {
  const porDia = new Map<string, Leitura>();
  for (const d of docs) {
    const t = typeof d.total === "string" && d.total.trim() ? Number(d.total) : d.total;
    if (!ehData(d.data) || typeof t !== "number" || !Number.isFinite(t) || t < 0) continue;
    if (d.data < p.baselineData || d.data > hoje || d.data > p.fim) continue;
    const origem = d.fonte === "zernio" ? "oficial" : "manual";
    if (porDia.get(d.data)?.origem === "oficial" && origem === "manual") continue;
    porDia.set(d.data, { data: d.data, total: t, origem });
  }
  return [...porDia.values()].sort((a, b) => a.data.localeCompare(b.data));
}

/** A última leitura oficial do período; só sem nenhuma oficial usa a manual. */
const resultado = (ls: Leitura[]) => ls.filter((l) => l.origem === "oficial").at(-1) || ls.at(-1) || null;

export interface Mes {
  mes: number;
  meta: number;
  /** `null` em mês futuro ou sem leitura. */
  leitura: Leitura | null;
  diferenca: number | null;
  /** Crescimento líquido no mês; `null` se faltar a leitura do mês ou a do anterior. */
  crescimento: number | null;
  planejado: number;
  situacao: "meta atingida" | "meta não atingida" | "em andamento" | "sem fechamento" | "sem dado" | "futuro";
}

export interface Janela {
  dias: number;
  de: Leitura;
  ate: Leitura;
  porDia: number;
  /** Total em 31/12 se o ritmo da janela se mantiver. */
  noFim: number;
  /** Dia em que a meta seria alcançada; `null` se não for alcançada dentro do projeto. */
  alcanca: string | null;
}

/** Variação por dia nas últimas `dias`. Exige cobrir ao menos 80% da janela, na mesma origem. */
export function janela(p: Projeto, leituras: Leitura[], atual: Leitura, dias: number): Janela | null {
  const desde = somarDias(atual.data, -dias);
  const de = leituras.find((l) => l.origem === atual.origem && l.data >= desde && l.data < atual.data);
  if (!de) return null;
  const vao = diasEntre(de.data, atual.data);
  if (vao < Math.ceil(dias * 0.8)) return null;
  const porDia = (atual.total - de.total) / vao;
  const noFim = Math.max(0, Math.round(atual.total + porDia * Math.max(0, diasEntre(atual.data, p.fim))));
  let alcanca: string | null = null;
  if (atual.total < p.meta && porDia > 0) {
    const quando = somarDias(atual.data, Math.ceil((p.meta - atual.total) / porDia));
    if (quando <= p.fim) alcanca = quando;
  }
  return { dias, de, ate: atual, porDia, noFim, alcanca };
}

export function painel5k(p: Projeto, docs: Obj[], hoje: string) {
  const leituras = lerLeituras(docs, p, hoje);
  const ano = p.inicio.slice(0, 4);
  const fase = hoje < p.inicio ? "antes" : hoje > p.fim ? "encerrado" : "andamento";
  const atual = resultado(leituras);
  const oficial = leituras.filter((l) => l.origem === "oficial").at(-1) || null;
  const mesAtual = fase === "antes" ? 1 : fase === "encerrado" ? 12 : Number(hoje.slice(5, 7));

  const doMes = (mes: number) => {
    const prefixo = `${ano}-${String(mes).padStart(2, "0")}`;
    return resultado(leituras.filter((l) => l.data.startsWith(prefixo)));
  };
  const meses: Mes[] = Array.from({ length: 12 }, (_, i) => {
    const mes = i + 1,
      meta = metaDoMes(p, mes),
      futuro = fase === "antes" || (fase === "andamento" && mes > mesAtual),
      leitura = futuro ? null : doMes(mes);
    const base = mes === 1 ? p.baseline : (doMes(mes - 1)?.total ?? null);
    const fim = fimDoMes(Number(ano), mes);
    let situacao: Mes["situacao"];
    if (futuro) situacao = "futuro";
    else if (leitura && leitura.total >= meta) situacao = "meta atingida";
    else if (fase === "andamento" && mes === mesAtual) situacao = "em andamento";
    else if (!leitura) situacao = "sem dado";
    // leitura de começo de mês não fecha o mês
    else situacao = diasEntre(leitura.data, fim) <= 3 ? "meta não atingida" : "sem fechamento";
    return {
      mes,
      meta,
      leitura,
      diferenca: leitura ? leitura.total - meta : null,
      crescimento: leitura && base !== null ? leitura.total - base : null,
      planejado: meta - (mes === 1 ? p.baseline : metaDoMes(p, mes - 1)),
      situacao,
    };
  });

  const total = atual?.total ?? null;
  const restantes = total === null ? null : Math.max(0, p.meta - total);
  const diasRestantes = fase === "antes" ? diasEntre(p.inicio, p.fim) + 1 : fase === "encerrado" ? 0 : diasEntre(hoje, p.fim) + 1;
  const porDia = restantes === null || (restantes > 0 && !diasRestantes) ? null : restantes ? restantes / diasRestantes : 0;
  const janelas = atual && fase !== "encerrado" ? JANELAS.map((d) => janela(p, leituras, atual, d)) : [null, null, null];

  const marcos = [3, 6, 9, 12].map((mes) => {
    const meta = metaDoMes(p, mes),
      prazo = fimDoMes(Number(ano), mes);
    const em = leituras.find((l) => l.data >= p.inicio && l.data <= prazo && l.total >= meta) || null;
    return {
      trimestre: mes / 3,
      meta,
      prazo,
      em: em?.data ?? null,
      situacao: em ? "atingido" : hoje <= prazo ? "a caminho" : "não confirmado",
    };
  });

  const idade = oficial ? diasEntre(oficial.data, hoje) : null;
  return {
    hoje,
    fase,
    leituras,
    atual,
    oficial,
    /** Registro manual posterior à última leitura oficial, mostrado à parte. */
    manualRecente: oficial ? leituras.filter((l) => l.origem === "manual" && l.data > oficial.data).at(-1) || null : null,
    defasagem: idade,
    desatualizado: idade !== null && fase === "andamento" && idade > DIAS_DE_DEFASAGEM,
    crescimento: total === null ? null : total - p.baseline,
    noMes: meses[mesAtual - 1]!.crescimento,
    progressoTotal: total === null ? null : total / p.meta,
    progressoIncremental: total === null ? null : (total - p.baseline) / (p.meta - p.baseline),
    restantes,
    diasRestantes,
    necessarioPorDia: porDia,
    necessarioPorSemana: porDia === null ? null : Math.min(porDia * 7, restantes!),
    janelas,
    observado: [...janelas].reverse().find(Boolean) || null,
    mesAtual,
    metaDoMes: metaDoMes(p, mesAtual),
    distanciaDaMeta: total === null ? null : total - metaDoMes(p, mesAtual),
    meses,
    marcos,
  };
}
export type Painel5k = ReturnType<typeof painel5k>;
