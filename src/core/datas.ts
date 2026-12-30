/** Datas são sempre texto local AAAA-MM-DD, para não sofrer com fuso horário. */
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const somarDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};

export const diasEntre = (de: string, ate: string) =>
  Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 864e5);

/** Rejeita também datas que não existem, como 31/02. */
export const ehData = (s?: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !isNaN(Date.parse(`${s}T12:00:00`)) && iso(new Date(`${s}T12:00:00`)) === s;

export const ehHora = (s?: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s ?? "");
