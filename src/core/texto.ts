export const normalizar = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** "[FÍSICO] 🏋️ Academia" e "academia" são o mesmo compromisso. */
export const chaveTitulo = (s: unknown) =>
  normalizar(String(s ?? "").replace(/^\s*\[[^\]]*\]\s*/, ""))
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** O importador grava a categoria do radar como "Muse · mini-aula". */
export const ehMiniAula = (categoria: unknown): boolean => /(^|· )mini-aula$/.test(String(categoria ?? "").trim());
