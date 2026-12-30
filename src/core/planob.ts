/** Falhas passageiras, em que vale tentar outro modelo. Limite de uso e falta de permissão não entram: trocar não resolve. */
const PASSAGEIRAS = ["upstream_error", "empty_completion"];

export async function comPlanoB<T>(
  tentar: (nivel: "default" | "complex") => Promise<T>,
  op: { podeRepetir: () => boolean; aoTrocar?: () => void },
): Promise<{ resposta: T; planoB: boolean }> {
  try {
    return { resposta: await tentar("default"), planoB: false };
  } catch (e) {
    const code = (e as { code?: string })?.code ?? "";
    if (!PASSAGEIRAS.includes(code) || !op.podeRepetir()) throw e;
    op.aoTrocar?.();
    return { resposta: await tentar("complex"), planoB: true };
  }
}

/** A resposta colada do ChatGPT costuma vir com conversa em volta do JSON. */
export function extrairJson(texto: string): unknown {
  const i = texto.indexOf("{"),
    f = texto.lastIndexOf("}");
  if (i < 0 || f <= i) throw new Error("Não achei o JSON nessa resposta. Copie a resposta inteira.");
  try {
    return JSON.parse(texto.slice(i, f + 1));
  } catch {
    throw new Error("Não achei o JSON nessa resposta. Copie a resposta inteira.");
  }
}
