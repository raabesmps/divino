import { diasEntre, iso, normalizar, somarDias } from "../core";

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
const AJUDA = `Esta é a demonstração, então eu sigo um roteiro e não uso IA. Experimente:
• o que eu tenho essa semana?
• marca academia quinta às 18h
• muda o dentista para sexta às 9h
• apaga a aula de Node de amanhã
• marca treino amanhã às 15h (bate com a entrevista)`;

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
const bonito = (d: string) => d.split("-").reverse().slice(0, 2).join("/");

export async function roteiro(prompt: string, op: Opcoes = {}): Promise<{ text: string }> {
  const diz = async (text: string) => {
    op.onText?.({ text });
    await new Promise((r) => setTimeout(r, 350));
    return { text };
  };
  const tool = (n: string) => op.tools?.find((x) => x.name === n);
  const ver = tool("ver_agenda"),
    propor = tool("propor_mudancas");
  if (!ver || !propor)
    return diz(
      "Na demonstração esta resposta é fixa: aqui o Claude devolveria o texto ajustado. Nada foi enviado para nenhum serviço.",
    );

  const pedido = prompt.split("MENSAGEM DELA AGORA\n").pop() ?? "";
  const t = normalizar(pedido),
    hoje = iso(new Date());
  op.onText?.({ text: "Olhando a sua agenda…" });
  const { compromissos } = await ver.execute({ de: hoje, ate: somarDias(hoje, 13) });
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
          ? `${ok} Só que ${r.conflitos[0].replace(/^.*?: Bate/, "bate")}. Quer mesmo assim?`
          : `${ok} Confere e toca em gravar.`,
      );
    } catch (e) {
      return diz(`Não deu: ${(e as Error).message}`);
    }
  };

  if (/^\s*(apaga|tira|cancela|remove)/.test(t)) {
    const c = achar();
    return c
      ? mandar({ acao: "apagar", id: c.id }, `Separei "${c.titulo}" do dia ${bonito(c.dia)} pra apagar.`)
      : diz("Não achei esse compromisso nos próximos 14 dias. Qual é o título?");
  }
  if (/^\s*(muda|passa|move|troca|remarca)/.test(t)) {
    const c = achar();
    if (!c) return diz("Não achei esse compromisso nos próximos 14 dias. Qual é o título?");
    if (!dia && !hora) return diz(`Achei "${c.titulo}". Pra qual dia e horário?`);
    return mandar(
      { acao: "mudar", id: c.id, data: dia ?? c.dia, ...(hora ? { inicio: hora, fim: maisUma(hora) } : {}) },
      `Montei a mudança de "${c.titulo}"${hora ? ", com 1 hora de duração" : ""}.`,
    );
  }
  if (
    /\b(marca|coloca|poe|agenda|cria)\b/.test(t) &&
    /\b(academia|treino|estudo|estudar|dentista|medico|cafe|reuniao)\b/.test(t)
  ) {
    if (!dia) return diz("Pra qual dia?");
    if (!hora) return diz("Que horas?");
    const [titulo, cor] = /academia|treino/.test(t)
      ? ["[FÍSICO] 🏋️ Academia", "6"]
      : /estud/.test(t)
        ? ["[ESTUDO] 📚 Estudo", "7"]
        : /dentista|medico/.test(t)
          ? ["[SAÚDE] 🩺 Consulta", "2"]
          : ["[PESSOAL] 💖 Encontro", "11"];
    return mandar(
      { acao: "criar", titulo, data: dia, inicio: hora, fim: maisUma(hora), cor },
      `Montei "${titulo}" pra ${bonito(dia)}, das ${hora} às ${maisUma(hora)}.`,
    );
  }
  if (/\b(tenho|tem|semana|livre|agenda)\b/.test(t)) {
    const l = compromissos.filter((c: any) => (dia ? c.dia === dia : diasEntre(hoje, c.dia) < 7));
    return diz(l.length ? l.map((c: any) => `${bonito(c.dia)} ${c.inicio} ${c.titulo}`).join("\n") : "Dia livre!");
  }
  return diz(AJUDA);
}
