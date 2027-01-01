import { iso, somarDias } from "../core";
import { agendaEntrevistas, agendaOficial, dados, type EventoDemo } from "./dados";
import { traduzirDados } from "./ingles";
import { roteiro } from "./roteiro";

declare const IDIOMA: "pt" | "en";
declare const CONFIG: { agenda2: string; agentes: Record<string, string> };

/** Faz o papel do ambiente em que o painel de verdade roda. Vive só na memória: recarregou, voltou ao início. */
export const quedas = { agenda: false, ia: false };
const erro = (code: string, message: string) => Object.assign(new Error(message), { code });
const copia = <T>(x: T): T => structuredClone(x);
/** Ponto de partida, já no idioma da página. */
const semente = <T>(x: T): T => (IDIOMA === "en" ? traduzirDados(copia(x)) : copia(x));

function banco() {
  const tab = new Map<string, Map<string, Record<string, unknown>>>();
  for (const [c, l] of Object.entries(semente(dados))) tab.set(c, new Map(l.map(({ id, ...x }) => [id, copia(x)])));
  const ouvintes = new Map<string, Set<() => void>>();
  const col = (c: string) => tab.get(c) ?? tab.set(c, new Map()).get(c)!;
  const avisa = (c: string) => ouvintes.get(c)?.forEach((f) => f());
  // imita a trava do ambiente real: só o mesmo dono renova, e ela vence sozinha
  const travas = new Map<string, { dono: string; ate: number }>();
  return {
    doc(caminho: string) {
      const [c, id] = caminho.split("/");
      return {
        get: async () => ({ id, exists: col(c).has(id), data: () => copia(col(c).get(id)) }),
        set: async (x: Record<string, unknown>) => {
          col(c).set(id, copia(x));
          avisa(c);
        },
        acquire: async ({ holder, ttlMs = 30_000 }: { holder: string; ttlMs?: number }) => {
          // os testes de tela derrubam a trava por aqui
          if ((window as any).travaDeTeste === "fora") throw erro("unavailable", "Queda simulada da trava.");
          const t = travas.get(caminho);
          if (t && t.dono !== holder && t.ate > Date.now()) return { acquired: false };
          travas.set(caminho, { dono: holder, ate: Date.now() + ttlMs });
          return { acquired: true };
        },
        delete: async () => {
          col(c).delete(id);
          avisa(c);
        },
      };
    },
    collection(c: string) {
      return {
        onSnapshot(cb: (s: { docs: { id: string; data: () => unknown }[] }) => void) {
          const f = () => cb({ docs: [...col(c)].map(([id, x]) => ({ id, data: () => copia(x) })) });
          if (!ouvintes.has(c)) ouvintes.set(c, new Set());
          ouvintes.get(c)!.add(f);
          setTimeout(f, 0);
          return () => ouvintes.get(c)!.delete(f);
        },
      };
    },
  };
}

function agenda() {
  const oficial = semente(agendaOficial),
    outra = semente(agendaEntrevistas);
  let n = 0;
  const dia = (e: EventoDemo) => String((e.start as any).dateTime ?? (e.start as any).date).slice(0, 10);
  const pontas = (a: any) =>
    a.allDay
      ? { start: { date: a.startTime.slice(0, 10) }, end: { date: a.endTime.slice(0, 10) } }
      : { start: { dateTime: a.startTime }, end: { dateTime: a.endTime } };
  return (ferramenta: string, a: any) => {
    if (quedas.agenda) throw erro("upstream_error", "Queda simulada da agenda.");
    if (ferramenta === "list_events") {
      const l = (a.calendarId === CONFIG.agenda2 ? outra : oficial).filter(
        (e) => dia(e) >= a.startTime.slice(0, 10) && dia(e) < a.endTime.slice(0, 10),
      );
      return { events: copia(l) };
    }
    if (ferramenta === "create_event") {
      const e = {
        id: `novo${++n}`,
        status: "confirmed",
        summary: a.summary,
        colorId: a.colorId ?? "",
        location: a.location ?? "",
        ...pontas(a),
      } as EventoDemo;
      oficial.push(e);
      return copia(e);
    }
    const i = oficial.findIndex((e) => e.id === a.eventId);
    if (i < 0) throw erro("tool_error", "Compromisso não encontrado.");
    if (ferramenta === "delete_event") return void oficial.splice(i, 1);
    Object.assign(
      oficial[i],
      a.summary ? { summary: a.summary } : {},
      a.colorId ? { colorId: a.colorId } : {},
      a.location ? { location: a.location } : {},
      a.startTime ? pontas(a) : {},
    );
    return copia(oficial[i]);
  };
}

function agentes() {
  const minutos: Record<string, number> = {
    agenda: 2,
    vagas: 1,
    pautas: 2,
    domingo: 3,
    hackathons: 3,
    eventos: 2,
    comedia: 1,
    faxina: 3,
    projetos: 4,
  };
  const manha = (n: number) => `${somarDias(iso(new Date()), n)}T10:00:00Z`;
  const lista = Object.entries(CONFIG.agentes).map(([k, id]) => ({
    id,
    enabled: k !== "espontaneas",
    next_run_at: manha(1),
    last_run:
      k === "espontaneas"
        ? undefined
        : {
            status: "ROUTINE_RUN_STATUS_SUCCEEDED",
            fired_at: manha(-1),
            finished_at: manha(-1).replace("10:00", `10:0${minutos[k] ?? 1}`),
          },
  }));
  return (ferramenta: string, a: any) => {
    if (ferramenta === "update_trigger") {
      const t = lista.find((x) => x.id === a.trigger_id);
      if (t && typeof a.enabled === "boolean") t.enabled = a.enabled;
    }
    return { data: copia(lista), has_more: false };
  };
}

export function claudeDeMentira() {
  const cal = agenda(),
    trig = agentes();
  // um post agendado direto no Zernio, sem rascunho no painel
  const agendadosDeFora = () => {
    const quando = new Date(Date.now() + 9 * 864e5);
    quando.setUTCHours(15, 30, 0, 0);
    return {
      posts: [
        {
          _id: "demo-externo-1",
          status: "scheduled",
          content: "Aviso agendado direto no Zernio",
          scheduledFor: quando.toISOString(),
          platforms: [{ platform: "linkedin", scheduledFor: quando.toISOString() }],
        },
      ],
      pagination: { pages: 1 },
    };
  };
  const mcp = {
    async callTool(servidor: string, ferramenta: string, args: any) {
      await new Promise((r) => setTimeout(r, 120));
      if (servidor === "Google Calendar") return { payload: cal(ferramenta, args) };
      if (servidor === "Claude Code Remote") return { payload: trig(ferramenta, args) };
      // os testes de tela trocam as respostas do Zernio por aqui
      const teste = (window as any).zernioDeTeste?.[args?.name ?? ferramenta];
      if (teste?.erro) throw erro(teste.erro, "Falha simulada do Zernio.");
      if (teste) return { payload: copia(teste) };
      if (ferramenta === "analytics_get_analytics") return { payload: { posts: [], accounts: [], pagination: { pages: 1 } } };
      // repete a última leitura sintética, para a sincronização da demonstração não falhar nem criar dado novo
      if (ferramenta === "accounts_get_follower_stats") {
        const ontem = dados.seguidores!.at(-1)!;
        return { payload: { stats: { [args.account_ids]: [{ date: ontem.data, followers: ontem.total }] }, accounts: [] } };
      }
      if (ferramenta === "call_tool" && args?.name === "posts_list_posts") return { payload: agendadosDeFora() };
      if (ferramenta === "call_tool" && args?.name === "accounts_get_account_health")
        return { payload: { tokenStatus: { valid: true, expiresAt: new Date(Date.now() + 45 * 864e5).toISOString() } } };
      throw erro("tool_error", "Na demonstração nada é enviado para redes sociais.");
    },
  };
  const ia = async (p: string, o?: object) => {
    if (quedas.ia) throw erro("upstream_error", "Queda simulada da IA.");
    return roteiro(p, o);
  };
  const sample = Object.assign(ia, {
    json: async () => {
      throw erro("capability_disabled", "Não disponível na demonstração.");
    },
    limits: () => ({}),
  });
  const downloads = {
    async save({ filename, data }: { filename: string; data: BlobPart }) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([data]));
      a.download = filename;
      a.click();
    },
  };
  const tudo: Record<string, unknown> = { db: banco(), sample, downloads, mcp };
  return { use: async (nome: string) => tudo[nome] ?? null };
}
