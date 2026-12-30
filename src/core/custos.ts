/** US$ por milhão de tokens. Fonte: https://platform.claude.com/docs/en/about-claude/pricing */
export interface Preco {
  entrada: number;
  saida: number;
  leituraCache: number;
  gravacaoCache1h: number;
}
export const PRECOS: Record<string, Preco> = {
  "claude-sonnet-5-5": { entrada: 2, saida: 10, leituraCache: 0.1, gravacaoCache1h: 4 },
  "claude-sonnet-5-6": { entrada: 2, saida: 10, leituraCache: 0.1, gravacaoCache1h: 4 },
};
export const PRECOS_CONFERIDOS_EM = "30/12/2026";
/** Só para o chat do painel, que não recebe a contagem de tokens. Aparece como "estimado". */
export const LETRAS_POR_TOKEN = 3.5;

export interface Custo {
  modelo?: string;
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
}
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export const totalTokens = (c?: Custo) => n(c?.input) + n(c?.output) + n(c?.cacheRead) + n(c?.cacheWrite);

/** Modelo sem preço conhecido devolve null: melhor "sem medição" do que um zero falso. */
export function emDolar(c?: Custo): number | null {
  const p = PRECOS[c?.modelo ?? ""];
  if (!p) return null;
  return (
    (n(c!.input) * p.entrada + n(c!.output) * p.saida + n(c!.cacheRead) * p.leituraCache + n(c!.cacheWrite) * p.gravacaoCache1h) /
    1e6
  );
}
