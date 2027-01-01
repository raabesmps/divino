/**
 * Regras da coleta do Zernio, sem tela nem banco. Aqui também ficam os nomes das ferramentas,
 * para a troca de versão da API mexer num lugar só (ver docs/zernio.md).
 */

/** Ferramentas da API v1 em uso e o nome que a documentação do Zernio dá para cada uma na v2. */
export const FERRAMENTAS_ZERNIO = [
  { v1: "analytics_get_analytics", v2: "get_post_metrics", via: "direta" },
  { v1: "accounts_get_follower_stats", v2: "get_account_metrics", via: "direta" },
  { v1: "media_generate_upload_link", v2: "create_media_upload_link", via: "direta" },
  { v1: "media_check_upload_status", v2: "get_media_upload_link", via: "direta" },
  { v1: "accounts_get_account_health", v2: "call_operation:getAccountHealth", via: "call_tool" },
  { v1: "analytics_sync_external_posts", v2: "call_operation:createExternalPostsSync", via: "call_tool" },
  { v1: "posts_create_post", v2: "create_post", via: "call_tool" },
  { v1: "posts_update_post", v2: "call_operation:updatePost", via: "call_tool" },
  { v1: "posts_delete_post", v2: "delete_post", via: "call_tool" },
  { v1: "posts_get_post", v2: "get_post", via: "call_tool" },
] as const;

/** O que pode ser chamado por `call_tool`: nada fora desta lista passa. */
export const POR_CALL_TOOL: string[] = FERRAMENTAS_ZERNIO.filter((f) => f.via === "call_tool").map((f) => f.v1);

export const ehTrocaDeVersao = (mensagem: string) =>
  /unknown tool|no such tool|tool [^.]{0,60}(not found|does not exist)/i.test(mensagem);

type Obj = Record<string, any>;

/** Número de verdade ou `null`. Vazio, texto solto e negativo contam como dado ausente, nunca como zero. */
export const medida = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export const digitos = (...t: unknown[]): string[] => t.flatMap((x) => String(x || "").match(/\d{15,}/g) || []);

/**
 * Os quatro identificadores de uma publicação, cada um com seu nome:
 * o interno é o id do documento no Divino e não aparece aqui.
 */
export function identidade(p: Obj, plataforma: Obj = {}) {
  const url = String(p.platformPostUrl || plataforma.platformPostUrl || "");
  const urn = String(plataforma.platformPostId || p.platformPostId || "");
  return {
    externo: String(p._id || ""), // post como o analytics do Zernio enxerga
    zernio: String(p.latePostId || ""), // post criado no Zernio (o que o rascunho guarda)
    urn, // LinkedIn
    url,
    numeros: digitos(url, urn),
  };
}
export type Identidade = ReturnType<typeof identidade>;

const semVinculo = (m: Obj) => !m.zernio_id && !digitos(m.url).length;

/**
 * Liga um post do Zernio ao rascunho e à linha de métricas. Na dúvida não liga:
 * duplicar uma linha se resolve na mão, misturar os números de dois posts não.
 */
export function casarPost(
  id: Identidade,
  dia: string,
  metricas: Obj[],
  rascunhos: Obj[],
  usadas: Set<string>,
  postsNoDia: number,
): { m?: Obj; r?: Obj } {
  const livres = metricas.filter((m) => !usadas.has(m.id));
  const r =
    rascunhos.find((r) => r.zernio_id && (r.zernio_id === id.externo || r.zernio_id === id.zernio)) ||
    rascunhos.find((r) => digitos(r.url_publicado).some((n) => id.numeros.includes(n)));
  let m =
    livres.find((m) => id.externo && m.zernio_id === id.externo) ||
    livres.find((m) => digitos(m.url).some((n) => id.numeros.includes(n))) ||
    livres.find((m) => id.zernio && m.zernio_post_id === id.zernio) ||
    (r && livres.find((m) => m.rascunho_id === r.id && semVinculo(m)));
  if (!m && postsNoDia === 1) {
    const doDia = livres.filter((m) => m.data === dia && semVinculo(m) && (!m.rascunho_id || m.rascunho_id === r?.id));
    if (doDia.length === 1) m = doDia[0];
  }
  return { m, r };
}

const CAMPOS = [
  ["impressoes", "impressions"],
  ["alcance", "reach"],
  ["seguidores_novos", "follows"],
  ["reacoes", "likes"],
  ["comentarios", "comments"],
  ["reposts", "shares"],
  ["salvamentos", "saves"],
  ["cliques", "clicks"],
  ["visitas_perfil", "profileViews"],
] as const;

/** Há o que gravar? Zero impressões só vale como número quando o Zernio diz que já leu o post. */
export const foiMedido = (analytics: Obj, sincronia?: string) => {
  const i = medida(analytics?.impressions);
  return i !== null && (i > 0 || sincronia === "synced");
};

/** Aplica os números sobre a linha atual. Ausente não vira zero e zero não apaga número maior. */
export function aplicarMedidas(atual: Obj, analytics: Obj) {
  const linha: Obj = { ...atual };
  const antes: Obj = {};
  let mudou = false;
  for (const [campo, chave] of CAMPOS) {
    const v = medida(analytics[chave]);
    if (v === null || (v === 0 && Number(linha[campo]) > 0)) continue;
    if (linha[campo] === "" || linha[campo] == null || Number(linha[campo]) !== v) {
      antes[campo] = linha[campo] ?? "";
      linha[campo] = v;
      mudou = true;
    }
  }
  return { linha, antes, mudou };
}

export const POR_PAGINA = 40;
export const MAX_PAGINAS = 10;

/** Lê todas as páginas, sem repetir post, e avisa quando a lista foi cortada no limite. */
export async function coletarPaginas(buscar: (pagina: number) => Promise<Obj>, maximo = MAX_PAGINAS) {
  const posts: Obj[] = [];
  const vistos = new Set<string>();
  let contas: Obj[] = [];
  for (let pagina = 1; pagina <= maximo; pagina++) {
    const r = await buscar(pagina);
    if (!Array.isArray(r?.posts)) throw { code: "formato", message: "a lista de posts veio em formato inesperado" };
    for (const p of r.posts) {
      const chave = String(p?._id || "");
      if (chave && vistos.has(chave)) continue;
      vistos.add(chave);
      posts.push(p);
    }
    if (pagina === 1 && Array.isArray(r.accounts)) contas = r.accounts;
    const total = medida(r.pagination?.pages);
    // sem a informação de páginas, só uma página incompleta prova que acabou
    if (total !== null ? pagina >= total : r.posts.length < POR_PAGINA) return { posts, contas, cortado: false };
  }
  return { posts, contas, cortado: true };
}

/**
 * Quais dias de seguidores gravar. `existente` devolve o que já está salvo, e o número anotado à mão
 * é preservado ao lado do oficial.
 */
export function seguidoresParaGravar(
  historico: Obj[],
  conta: Obj | undefined,
  existente: (dia: string) => Obj | undefined,
  diaDe: (instante: string) => string,
  hoje: string,
) {
  const pontos = new Map<string, number>();
  const anota = (dia: string, total: number | null) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dia) && total !== null && total > 0) pontos.set(dia, total);
  };
  for (const h of historico) anota(String(h?.date || "").slice(0, 10), medida(h?.followers));
  const quando = conta?.followersLastUpdated || conta?.lastUpdated;
  anota(quando ? diaDe(quando) : hoje, medida(conta?.followersCount ?? conta?.currentFollowers));
  const gravar: Obj[] = [];
  for (const [data, total] of pontos) {
    const velho = existente(data);
    if (velho && Number(velho.total) === total) continue;
    gravar.push({
      ...(velho || {}),
      data,
      total,
      fonte: "zernio",
      ...(velho && !velho.fonte && velho.manual == null ? { manual: velho.total } : {}),
    });
  }
  return { gravar, lidos: pontos.size };
}

export const DIAS_DE_AVISO = 14;
export const DIAS_SEM_CONFERIR = 7;
export type EstadoConexao = "saudavel" | "expirando" | "expirada" | "desconhecida";

/** Só o que a tela precisa da resposta de saúde: nada de token, escopo ou id. */
export function lerSaude(resposta: Obj, agora: Date) {
  const t = resposta?.tokenStatus || {};
  const expira = typeof t.expiresAt === "string" && !isNaN(Date.parse(t.expiresAt)) ? t.expiresAt : "";
  return {
    conferido: agora.toISOString(),
    expira,
    valida: typeof t.valid === "boolean" ? t.valid : null,
    precisaReconectar: resposta?.needsReconnect === true || t.valid === false,
  };
}
export type Saude = ReturnType<typeof lerSaude>;

export function estadoConexao(s: Partial<Saude> | undefined, agora: Date): { estado: EstadoConexao; dias: number | null } {
  const fim = Date.parse(s?.expira || "");
  const dias = isNaN(fim) ? null : Math.ceil((fim - agora.getTime()) / 864e5);
  if (s?.precisaReconectar || (dias !== null && fim <= agora.getTime())) return { estado: "expirada", dias };
  const idade = (agora.getTime() - Date.parse(s?.conferido || "")) / 864e5;
  if (!(idade <= DIAS_SEM_CONFERIR) || dias === null) return { estado: "desconhecida", dias };
  return { estado: dias <= DIAS_DE_AVISO ? "expirando" : "saudavel", dias };
}

/** Limita o tempo de uma leitura. Não usar em escrita: ela pode ter acontecido mesmo sem resposta. */
export function comPrazo<T>(promessa: Promise<T>, ms = 45_000): Promise<T> {
  let relogio: ReturnType<typeof setTimeout>;
  const limite = new Promise<never>((_, falha) => {
    relogio = setTimeout(() => falha({ code: "server_unavailable", message: "o Zernio demorou demais" }), ms);
  });
  return Promise.race([promessa, limite]).finally(() => clearTimeout(relogio));
}
