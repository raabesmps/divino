import { chaveTitulo } from "./texto";

export interface Compromisso {
  id: string;
  title: string;
  date: string;
  start: string;
  end: string;
  all?: boolean;
  free?: boolean;
  color?: string;
  /** Vem da agenda secundária, que é só leitura. */
  outra?: boolean;
}

export const sobrepoe = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  a.start < b.end && b.start < a.end;

const postAutomatico = (e: Compromisso) => /agendado no zernio/i.test(e.title);

/** Pares que ocupam o mesmo horário. Feito por código: não depende de o modelo "perceber". */
export function acharChoques(eventos: Compromisso[], agora: { dia: string; hora: string }): [Compromisso, Compromisso][] {
  const validos = eventos.filter(
    (e) =>
      !e.all && !e.free && !postAutomatico(e) && e.start && (e.date > agora.dia || (e.date === agora.dia && e.end > agora.hora)),
  );
  const pares: [Compromisso, Compromisso][] = [];
  validos.forEach((a, i) =>
    validos.slice(i + 1).forEach((b) => {
      if (a.date === b.date && sobrepoe(a, b) && chaveTitulo(a.title) !== chaveTitulo(b.title)) pares.push([a, b]);
    }),
  );
  return pares;
}
