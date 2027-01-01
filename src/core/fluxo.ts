/**
 * Fluxo guiado do post: em que passo ele está e qual é a próxima ação. Só lê o que já existe
 * (status, opção de espontânea, agendamento e planejamento); nenhum estado novo vai para o banco.
 */
import { ehData, ehHora } from "./datas";

type Obj = Record<string, any>;

export const PASSOS = ["Pauta", "Revisão", "Preparação e agendamento", "Agendado", "Publicado"] as const;

/** Espontânea que ainda concorre com as outras do mesmo dia. */
export const opcaoAberta = (r: Obj) =>
  r?.categoria === "espontânea" && !!r.opcao && r.status === "rascunho" && r.escolhida !== "sim";

/** Posição em PASSOS; -1 quando foi descartado. */
export function passoDaPauta(r: Obj): number {
  if (r.status === "publicado") return 4;
  if (r.status === "agendado") return 3;
  if (r.status === "aprovado") return 2;
  if (r.status === "descartado") return -1;
  return opcaoAberta(r) ? 0 : 1;
}

export type AcaoDoPost = "aceitar" | "aprovar" | "preparar" | "confirmar" | "conferir" | "metricas" | "recuperar";
export const NOME_DA_ACAO: Record<AcaoDoPost, string> = {
  aceitar: "Aceitar pauta",
  aprovar: "Aprovar texto e continuar",
  preparar: "Preparar agendamento",
  confirmar: "Confirmar agendamento",
  conferir: "Conferir publicação",
  metricas: "Registrar métricas",
  recuperar: "Recuperar",
};

/** A única ação principal do passo. `preparando`: a área de agendamento já está aberta. */
export function acaoDaPauta(r: Obj, preparando = false): AcaoDoPost {
  const passo = passoDaPauta(r);
  if (passo === 2) return preparando ? "confirmar" : "preparar";
  return (["aceitar", "aprovar", "preparar", "conferir", "metricas"] as const)[passo] ?? "recuperar";
}

export function situacaoDaPauta(r: Obj): string {
  if (r.status === "agendado") return r.zernio_id ? "Agendado no Zernio" : "Agendado por fora";
  return ["Pauta", "Rascunho", "Aprovado, falta agendar", "", "Publicado"][passoDaPauta(r)] ?? "Descartado";
}

/**
 * Dia e horário do planejamento editorial. O que está no próprio post vale primeiro; o que faltar
 * vem do registro de planejamento vinculado à mesma pauta (coleção importados).
 */
export function planoDaPauta(r: Obj, importados: Obj[] = []): { dia: string; hora: string } {
  const plano = r.muse_id
    ? importados.find((i) => i.resultado === "vinculado" && i.pauta === r.muse_id)?.planejamento
    : undefined;
  return {
    dia: [r.dia_sugerido, plano?.dia_sugerido].find((d) => ehData(d)) ?? "",
    hora: [r.hora_planejada, plano?.horario_sugerido].find((h) => ehHora(h)) ?? "",
  };
}

/**
 * O que já vem preenchido na área de agendamento. Um agendamento existente nunca é trocado, e data
 * que já passou não é sugerida.
 */
export function camposDoAgendamento(r: Obj, importados: Obj[], hoje: string, horaPadrao: string) {
  const plano = planoDaPauta(r, importados);
  return {
    data: r.agendar_data || (plano.dia >= hoje ? plano.dia : ""),
    hora: r.agendar_hora || plano.hora || horaPadrao,
    doPlano: !r.agendar_hora && !!plano.hora,
  };
}
