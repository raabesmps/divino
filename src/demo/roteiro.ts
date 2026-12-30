import { jaEmIngles, traduzir } from "./ingles";
import { diasEntre, iso, normalizar, somarDias } from "../core";

declare const IDIOMA: "pt" | "en";
const f = (pt: string, en: string) => (IDIOMA === "en" ? en : pt);
const nome = (s: string) => (IDIOMA === "en" ? traduzir(s) : s);

/** O roteiro entende português. O pedido em inglês é convertido palavra por palavra antes. */
const PARA_PT: [RegExp, string][] = [
  [/\bday after tomorrow\b/g, "depois de amanha"],
  [/\btomorrow('s)?\b/g, "amanha"],
  [/\btoday('s)?\b/g, "hoje"],
  [/\bsunday('s)?\b/g, "domingo"],
  [/\bmonday('s)?\b/g, "segunda"],
  [/\btuesday('s)?\b/g, "terca"],
  [/\bwednesday('s)?\b/g, "quarta"],
  [/\bthursday('s)?\b/g, "quinta"],
  [/\bfriday('s)?\b/g, "sexta"],
  [/\bsaturday('s)?\b/g, "sabado"],
  [
    /\bwhat('s| is| do i have).*?(?=\b(hoje|amanha|domingo|segunda|terca|quarta|quinta|sexta|sabado|this|on|week)\b|$)/,
    "o que tenho ",
  ],
  [/\b(delete|remove|cancel)\b/g, "apaga"],
  [/\b(move|change|reschedule)\b/g, "muda"],
  [/\b(book|add|schedule|create|put)\b/g, "marca"],
  [/\b(gym|workout|training)\b/g, "academia"],
  [/\bstudy(ing)?\b/g, "estudo"],
  [/\bdoctor\b/g, "medico"],
  [/\bcoffee\b/g, "cafe"],
  [/\bmeeting\b/g, "reuniao"],
  [/\bweek\b/g, "semana"],
  [/\bfree\b/g, "livre"],
];
function paraPt(t: string) {
  const horas = t.replace(
    /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/g,
    (_, h, m, p) => `${(+h % 12) + (p === "pm" ? 12 : 0)}:${m ?? "00"}`,
  );
  return PARA_PT.reduce((x, [de, para]) => x.replace(de, para), horas).trim();
}

/**
 * Respostas roteirizadas da demonstração. NÃO é um modelo de IA: são poucas regras fixas que chamam
 * as mesmas ferramentas que a Muricy de verdade usa, para que a validação e a aprovação sejam reais.
 */
interface Ferramenta {
  name: string;
  execute: (a: Record<string, unknown>) => Promise<any>;
}
type Opcoes = { tools?: Ferramenta[]; onText?: (x: { text: string }) => void };

const DIAS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const AJUDA = () =>
  f(
    `Esta é a demonstração, então eu sigo um roteiro e não uso IA. Experimente:
• o que eu tenho essa semana?
• marca academia quinta às 18h
• muda o dentista para sexta às 9h
• apaga a aula de Node de amanhã
• marca treino amanhã às 15h (bate com a entrevista)`,
    `This is the demo, so I follow a script and use no AI. Try:
• what do I have this week?
• book the gym on Thursday at 6pm
• move the dentist to Friday at 9am
• delete tomorrow's Node class
• book the gym tomorrow at 3pm (clashes with the interview)`,
  );

function acharDia(t: string): string | null {
  const hoje = iso(new Date());
  if (/depois de amanha/.test(t)) return somarDias(hoje, 2);
  if (/\bamanha\b/.test(t)) return somarDias(hoje, 1);
  if (/\bhoje\b/.test(t)) return hoje;
  const i = DIAS.findIndex((n) => new RegExp(`\\b${n}\\b`).test(t));
  if (i < 0) return null;
  return somarDias(hoje, (i - new Date(`${hoje}T12:00:00`).getDay() + 7) % 7 || 7);
}
function acharHora(t: string): string | null {
  const m = t.match(/\b(\d{1,2})(?:h(\d{2})?|:(\d{2}))(?!\d)/);
  return m && +m[1] < 23 ? `${m[1].padStart(2, "0")}:${m[2] ?? m[3] ?? "00"}` : null;
}
const maisUma = (h: string) => `${String(+h.slice(0, 2) + 1).padStart(2, "0")}${h.slice(2)}`;
const bonito = (d: string) => nome(d.split("-").reverse().slice(0, 2).join("/"));

const choque = (r: { conflitos: string[] }) => nome(r.conflitos[0].replace(/^.*?: Bate/, "Bate"));

export async function roteiro(prompt: string, op: Opcoes = {}): Promise<{ text: string }> {
  const diz = async (text: string) => {
    if (IDIOMA === "en") jaEmIngles(text);
    op.onText?.({ text });
    await new Promise((r) => setTimeout(r, 350));
    return { text };
  };
  const tool = (n: string) => op.tools?.find((x) => x.name === n);
  const ver = tool("ver_agenda"),
    propor = tool("propor_mudancas");
  if (!ver || !propor)
    return diz(
      nome(
        "Na demonstração esta resposta é fixa: aqui o Claude devolveria o texto ajustado. Nada foi enviado para nenhum serviço.",
      ),
    );

  const pedido = prompt.split("MENSAGEM DELA AGORA\n").pop() ?? "";
  const t = IDIOMA === "en" ? paraPt(normalizar(pedido)) : normalizar(pedido),
    hoje = iso(new Date());
  op.onText?.({ text: f("Olhando a sua agenda…", "Looking at your calendar…") });
  const { compromissos } = await ver.execute({ de: hoje, ate: somarDias(hoje, 13) });
  compromissos.sort((x: any, y: any) => (x.dia + x.inicio).localeCompare(y.dia + y.inicio));
  const dia = acharDia(t),
    hora = acharHora(t);

  const achar = () => {
    const l = compromissos.filter((c: any) =>
      normalizar(c.titulo)
        .replace(/[^a-z ]/g, " ")
        .split(/\s+/)
        .some((p) => p.length > 3 && t.includes(p) && !DIAS.includes(p)),
    );
    return (/^\s*(apaga|tira|cancela|remove)/.test(t) && dia ? l.filter((c: any) => c.dia === dia) : l)[0];
  };
  const mandar = async (item: object, ok: string) => {
    try {
      const r = await propor.execute({ itens: [item] });
      return diz(
        r.conflitos.length
          ? f(
              `${ok} Só que ${choque(r).replace("Bate", "bate")}. Quer mesmo assim?`,
              `${ok} But it ${choque(r).replace("Clashes", "clashes")}. Go ahead anyway?`,
            )
          : `${ok} ${f("Confere e toca em gravar.", "Check it and tap save.")}`,
      );
    } catch (e) {
      return diz(f(`Não deu: ${(e as Error).message}`, "That did not pass the checks. Try another day or time."));
    }
  };

  if (/^\s*(apaga|tira|cancela|remove)/.test(t)) {
    const c = achar();
    return c
      ? mandar(
          { acao: "apagar", id: c.id },
          f(
            `Separei "${c.titulo}" do dia ${bonito(c.dia)} pra apagar.`,
            `I set "${nome(c.titulo)}" on ${bonito(c.dia)} aside for deletion.`,
          ),
        )
      : diz(
          f(
            "Não achei esse compromisso nos próximos 14 dias. Qual é o título?",
            "I could not find that event in the next 14 days. What is its title?",
          ),
        );
  }
  if (/^\s*(muda|passa|move|troca|remarca)/.test(t)) {
    const c = achar();
    if (!c)
      return diz(
        f(
          "Não achei esse compromisso nos próximos 14 dias. Qual é o título?",
          "I could not find that event in the next 14 days. What is its title?",
        ),
      );
    if (!dia && !hora)
      return diz(f(`Achei "${c.titulo}". Pra qual dia e horário?`, `Found "${nome(c.titulo)}". Which day and time?`));
    return mandar(
      { acao: "mudar", id: c.id, data: dia ?? c.dia, ...(hora ? { inicio: hora, fim: maisUma(hora) } : {}) },
      f(
        `Montei a mudança de "${c.titulo}"${hora ? ", com 1 hora de duração" : ""}.`,
        `I drafted the change to "${nome(c.titulo)}"${hora ? ", one hour long" : ""}.`,
      ),
    );
  }
  if (
    /\b(marca|coloca|poe|agenda|cria)\b/.test(t) &&
    /\b(academia|treino|estudo|estudar|dentista|medico|cafe|reuniao)\b/.test(t)
  ) {
    if (!dia) return diz(f("Pra qual dia?", "Which day?"));
    if (!hora) return diz(f("Que horas?", "What time?"));
    const [titulo, cor] = /academia|treino/.test(t)
      ? [f("[FÍSICO] 🏋️ Academia", "[FÍSICO] 🏋️ Gym"), "6"]
      : /estud/.test(t)
        ? [f("[ESTUDO] 📚 Estudo", "[ESTUDO] 📚 Study"), "7"]
        : /dentista|medico/.test(t)
          ? [f("[SAÚDE] 🩺 Consulta", "[SAÚDE] 🩺 Appointment"), "2"]
          : [f("[PESSOAL] 💖 Encontro", "[PESSOAL] 💖 Catch-up"), "11"];
    return mandar(
      { acao: "criar", titulo, data: dia, inicio: hora, fim: maisUma(hora), cor },
      f(
        `Montei "${titulo}" pra ${bonito(dia)}, das ${hora} às ${maisUma(hora)}.`,
        `I drafted "${nome(titulo)}" on ${bonito(dia)}, from ${hora} to ${maisUma(hora)}.`,
      ),
    );
  }
  if (/\b(tenho|tem|semana|livre|agenda)\b/.test(t)) {
    const l = compromissos.filter((c: any) => (dia ? c.dia === dia : diasEntre(hoje, c.dia) < 7));
    return diz(
      l.length ? l.map((c: any) => `${bonito(c.dia)} ${c.inicio} ${nome(c.titulo)}`).join("\n") : f("Dia livre!", "Free day!"),
    );
  }
  return diz(AJUDA());
}
