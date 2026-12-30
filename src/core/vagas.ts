import { somarDias } from "./datas";
import { normalizar } from "./texto";

export interface Vaga {
  cargo?: string;
  tecnologias?: string | string[];
  status?: string;
  candidatada_em?: string;
  analisada?: string;
}

export const DIAS_SEM_RETORNO = 30;
const IA =
  /python|\bia\b|\bai\b|\bllm|machine learning|\bdados\b|\bdata\b|langgraph|agentic|artificial intelligence|inteligencia artificial/;
const JS = /node|react|angular|typescript|javascript|nest|next\.?js|front/;

/** O cargo pesa mais que a lista de tecnologias, que costuma citar de tudo. */
export function classificarStack(v: Vaga, minha: RegExp): "minha" | "js" | "ia" | "outras" {
  const cargo = normalizar(v.cargo);
  const tudo = `${cargo} ${normalizar(Array.isArray(v.tecnologias) ? v.tecnologias.join(" ") : v.tecnologias)}`;
  if (minha.test(tudo)) return "minha";
  if (/node|react|angular/.test(cargo)) return "js";
  if (IA.test(cargo)) return "ia";
  if (JS.test(tudo)) return "js";
  return IA.test(tudo) ? "ia" : "outras";
}

export const semRetorno = (v: Vaga, hoje: string) =>
  v.status === "candidatada" && (v.candidatada_em || v.analisada || "") < somarDias(hoje, -DIAS_SEM_RETORNO);

/** Corrige cargos que chegaram como endereço: "php-laravel-engineer". */
export function cargoLegivel(c?: string) {
  const s = String(c || "Vaga");
  if (!/^[a-z0-9]+(-[a-z0-9]+)+$/.test(s)) return s;
  return s
    .split("-")
    .map((w) => (/^(php|ia|ai|ti)$/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}
