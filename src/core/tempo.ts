import { somarDias } from "./datas";

/** Duração em segundos de cada rodada, por tarefa e hora de início. O relógio é o da plataforma, não o do agente. */
export type Tempos = Record<string, Record<string, number>>;
export interface Rodada {
  fired_at?: string;
  finished_at?: string;
}
export interface Execucao {
  id: string;
  quando?: string;
  /** Segundos anotados pelo próprio agente. Só para quem roda várias vezes por dia. */
  duracao_s?: number;
}
export const DIAS_GUARDADOS = 120;
const valido = (s: unknown): s is number => typeof s === "number" && s > 0 && s < 6 * 3600;

/** A plataforma só informa a última rodada de cada tarefa. Devolve null quando não há nada novo, para não gravar à toa. */
export function guardarTempos(antes: Tempos, ultimas: Record<string, Rodada | null | undefined>, hoje: string): Tempos | null {
  const depois = structuredClone(antes);
  let mudou = false;
  for (const [id, r] of Object.entries(ultimas)) {
    if (!r?.fired_at || !r.finished_at) continue;
    const s = Math.round((Date.parse(r.finished_at) - Date.parse(r.fired_at)) / 1000);
    if (!valido(s) || depois[id]?.[r.fired_at] === s) continue;
    (depois[id] ??= {})[r.fired_at] = s;
    mudou = true;
  }
  if (!mudou) return null;
  const limite = somarDias(hoje, -DIAS_GUARDADOS);
  for (const l of Object.values(depois)) for (const h of Object.keys(l)) if (h.slice(0, 10) < limite) delete l[h];
  return depois;
}

/** Um agente pode registrar várias etapas numa rodada só. Quem roda mais de uma vez por dia põe a hora no id: vagas-2027-01-02-0810. */
const chaveRodada = (x: Execucao) => (/-\d{2}-\d{4}$/.test(x.id) ? x.id : (x.quando ?? ""));

export function resumirTempo(execucoes: Execucao[], guardados: Record<string, number> = {}, de: string, ate: string) {
  const noPeriodo = execucoes.filter((x) => (x.quando ?? "") >= de && (x.quando ?? "") <= ate);
  const anotados = noPeriodo.filter((x) => valido(x.duracao_s)).sort((a, b) => a.id.localeCompare(b.id));
  // nunca soma as duas fontes: seria contar a mesma rodada duas vezes
  const medidas = anotados.length
    ? anotados.map((x) => x.duracao_s!)
    : Object.entries(guardados)
        .filter(([h]) => h.slice(0, 10) >= de && h.slice(0, 10) <= ate)
        .sort()
        .map(([, s]) => s);
  const segundos = medidas.reduce((a, b) => a + b, 0);
  const antes = medidas.slice(0, -1);
  const media = antes.length ? antes.reduce((a, b) => a + b, 0) / antes.length : 0;
  return {
    rodadas: Math.max(new Set(noPeriodo.map(chaveRodada)).size, medidas.length),
    medidas: medidas.length,
    segundos,
    /** A última levou mais que o dobro da média das outras. Com menos de 4 para comparar, não dá para dizer. */
    foraDoNormal: antes.length >= 4 && medidas[medidas.length - 1] > media * 2,
  };
}
