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

/** Série diária de um post (E3): a operação da v2 que o conector atual já atende, e a leitura da v1. */
export const LEITURAS_DE_SERIE = ["metrics_get_post_metrics", "analytics_get_post_timeline"];

/** Lista dos agendados, só leitura: mostra no calendário o que foi agendado fora do painel. */
export const LEITURA_DE_AGENDADOS = "posts_list_posts";

/** O que pode ser chamado por `call_tool`: nada fora desta lista passa. */
export const POR_CALL_TOOL: string[] = [
  ...FERRAMENTAS_ZERNIO.filter((f) => f.via === "call_tool").map((f) => f.v1),
  ...LEITURAS_DE_SERIE,
  LEITURA_DE_AGENDADOS,
];

export const ehTrocaDeVersao = (mensagem: string) =>
  /unknown tool|no such tool|tool [^.]{0,60}(not found|does not exist)/i.test(mensagem);

type Obj = Record<string, any>;

/** Número ou texto numérico, senão `null`: em branco, lista, objeto e negativo nunca viram zero. */
export const medida = (v: unknown): number | null => {
  if (typeof v !== "number" && !(typeof v === "string" && /^\s*\d+(\.\d+)?\s*$/.test(v))) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export const digitos = (...t: unknown[]): string[] => t.flatMap((x) => String(x || "").match(/\d{15,}/g) || []);

/** Identificador como texto, ou "" quando o que veio não serve para identificar nada. */
const chaveTexto = (v: unknown): string => {
  const t = typeof v === "string" ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : "";
  return t === "undefined" || t === "null" || t === "[object Object]" ? "" : t;
};

/**
 * Os quatro identificadores de uma publicação, cada um com seu nome:
 * o interno é o id do documento no Divino e não aparece aqui.
 */
export function identidade(p: Obj, plataforma: Obj = {}) {
  const url = chaveTexto(p.platformPostUrl) || chaveTexto(plataforma.platformPostUrl);
  const urn = chaveTexto(plataforma.platformPostId) || chaveTexto(p.platformPostId);
  return {
    externo: chaveTexto(p._id), // post como o analytics do Zernio enxerga
    zernio: chaveTexto(p.latePostId), // post criado no Zernio (o que o rascunho guarda)
    urn, // LinkedIn
    url,
    numeros: digitos(url, urn),
  };
}
export type Identidade = ReturnType<typeof identidade>;

/** Id do documento de uma linha nova. Vazio quer dizer que o post não pode ser salvo. */
export const chavePost = (id: Identidade) => {
  const base = id.numeros[0] || id.externo || id.zernio;
  return base ? "z" + base.replace(/[^\w-]/g, "-") : "";
};

const semVinculo = (m: Obj) => !m.zernio_id && !m.zernio_post_id && !digitos(m.url).length;

/** Números do LinkedIn separados por tipo: share, activity e ugcPost têm numeração própria. */
function urns(...textos: unknown[]) {
  const porTipo = new Map<string, Set<string>>();
  for (const t of textos)
    for (const [, tipo, n] of String(t || "").matchAll(/(share|activity|ugcpost)(?:%3a|[:_-])(\d{15,})/gi)) {
      const k = tipo!.toLowerCase();
      porTipo.set(k, (porTipo.get(k) || new Set()).add(n!));
    }
  return porTipo;
}

/** Há, no mesmo tipo, dois lados sem nenhum número em comum? Tipos diferentes não se contradizem. */
const urnsDivergem = (a: Map<string, Set<string>>, b: Map<string, Set<string>>) =>
  [...a].some(([tipo, numeros]) => b.has(tipo) && ![...numeros].some((n) => b.get(tipo)!.has(n)));

/** Rascunhos que podem ser deste post. Num conflito, nenhum deles é gravado. */
export const rascunhosDoPost = (id: Identidade, rascunhos: Obj[]) => {
  // sem `latePostId`, o `_id` é o único que pode ser o do post criado
  const criado = id.zernio || id.externo;
  return rascunhos.filter(
    (r) => (criado && r.zernio_id === criado) || digitos(r.url_publicado).some((n) => id.numeros.includes(n)),
  );
};

/**
 * Liga um post do Zernio ao rascunho e à linha de métricas. Na dúvida não liga: com mais de um
 * candidato, ou com ids que se contradizem, devolve `conflito` para alguém conferir.
 */
export function casarPost(
  id: Identidade,
  dia: string,
  metricas: Obj[],
  rascunhos: Obj[],
  postsNoDia: number,
  listaCompleta = true,
): { m?: Obj; r?: Obj; conflito?: string } {
  const mesmoNumero = (url: unknown) => digitos(url).some((n) => id.numeros.includes(n));
  const rs = rascunhosDoPost(id, rascunhos);
  if (rs.length > 1) return { conflito: "mais de um rascunho para o mesmo post" };
  const r = rs[0];
  let ms = metricas.filter(
    (m) => (id.externo && m.zernio_id === id.externo) || (id.zernio && m.zernio_post_id === id.zernio) || mesmoNumero(m.url),
  );
  if (!ms.length && r) ms = metricas.filter((m) => m.rascunho_id === r.id && semVinculo(m));
  if (!ms.length && listaCompleta && postsNoDia === 1) {
    const doDia = metricas.filter((m) => m.data === dia && semVinculo(m) && (!m.rascunho_id || m.rascunho_id === r?.id));
    if (doDia.length === 1) ms = doDia;
  }
  if (ms.length > 1) return { r, conflito: "mais de uma linha de métricas para o mesmo post" };
  const m = ms[0];
  if (
    m &&
    ((id.externo && m.zernio_id && m.zernio_id !== id.externo) ||
      (id.zernio && m.zernio_post_id && m.zernio_post_id !== id.zernio))
  )
    return { r, conflito: "a linha já pertence a outro id do Zernio" };
  // vale mesmo quando o candidato veio por um id do Zernio
  const doPost = urns(id.url, id.urn);
  if (
    urnsDivergem(urns(id.url), urns(id.urn)) ||
    (m && urnsDivergem(doPost, urns(m.url, m.urn))) ||
    (r && urnsDivergem(doPost, urns(r.url_publicado)))
  )
    return { r, conflito: "os endereços do LinkedIn se contradizem" };
  return { m, r };
}

export type Plano = { chave: string; m?: Obj; r?: Obj; conflito?: string };

/** Decide o destino de todos os posts antes de gravar, para a ordem da lista não escolher nada. */
export function planejar(
  posts: { id: Identidade; dia: string }[],
  metricas: Obj[],
  rascunhos: Obj[],
  listaCompleta: boolean,
): Plano[] {
  const conta = (valores: unknown[]) => {
    const n = new Map<unknown, number>();
    for (const v of valores) if (v) n.set(v, (n.get(v) || 0) + 1);
    return n;
  };
  const porDia = conta(posts.map((p) => p.dia));
  const porNumero = conta(posts.flatMap((p) => [...new Set(p.id.numeros)]));
  const porCriado = conta(posts.map((p) => p.id.zernio));
  const planos: Plano[] = posts.map(({ id, dia }) => ({
    chave: chavePost(id),
    ...(chavePost(id) ? casarPost(id, dia, metricas, rascunhos, porDia.get(dia) || 1, listaCompleta) : {}),
  }));
  // chave final: a linha que seria atualizada ou o documento que seria criado
  const destino = (p: Plano) => p.m?.id || p.chave;
  const linhas = conta(planos.map(destino));
  const textos = conta(planos.map((p) => p.r?.id));
  return planos.map((p, i) => {
    const { id } = posts[i]!;
    if (!p.chave || p.conflito) return p;
    if (linhas.get(destino(p))! > 1) return { chave: p.chave, conflito: "dois posts disputam a mesma chave" };
    const repetido = id.numeros.some((n) => porNumero.get(n)! > 1) || porCriado.get(id.zernio)! > 1 || textos.get(p.r?.id)! > 1;
    if (repetido) return { chave: p.chave, conflito: "dois posts disputam o mesmo registro" };
    if (!p.m && metricas.some((m) => m.id === p.chave))
      return { chave: p.chave, conflito: "já existe uma linha com esta chave e outros ids" };
    return p;
  });
}

/** Linhas sem vínculo no dia que nenhum post reivindicou: podem ser o mesmo post anotado à mão. */
export const possivelRepeticao = (dia: string, metricas: Obj[], planos: Plano[]) => {
  const usadas = new Set(planos.map((p) => p.m?.id).filter(Boolean));
  return metricas.some((m) => m.data === dia && semVinculo(m) && !usadas.has(m.id));
};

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

/**
 * Podem diminuir (retenção e revisões da plataforma), e a queda é aceita. Só a ida direta a zero é
 * tratada como suspeita, mesmo com o post sincronizado.
 */
const ZERO_SUSPEITO = ["impressoes", "alcance"];

/**
 * Aplica os números sobre a linha atual. Ausente não é gravado. Zero confirmado (post sincronizado)
 * vale; zero suspeito mantém o último número e fica anotado em `zernio_suspeito`.
 */
export function aplicarMedidas(atual: Obj, analytics: Obj, sincronia?: string) {
  const linha: Obj = { ...atual };
  const antes: Obj = {};
  const suspeitos: string[] = [];
  const confirmado = sincronia === "synced";
  const incompleto = !!sincronia && !confirmado;
  let mudou = false;
  for (const [campo, chave] of CAMPOS) {
    const bruto = analytics[chave];
    const v = medida(bruto);
    if (v === null) {
      if (bruto !== undefined && bruto !== null && bruto !== "") suspeitos.push(campo);
      continue;
    }
    const temMaior = Number(linha[campo]) > 0;
    const semValor = linha[campo] === "" || linha[campo] == null;
    if (v === 0 && ((temMaior && (!confirmado || ZERO_SUSPEITO.includes(campo))) || (semValor && incompleto))) {
      suspeitos.push(campo);
      continue;
    }
    if (semValor || Number(linha[campo]) !== v) {
      antes[campo] = linha[campo] ?? "";
      linha[campo] = v;
      mudou = true;
    }
  }
  const marca = suspeitos.join(", ");
  if (marca !== (atual.zernio_suspeito || "")) {
    linha.zernio_suspeito = marca;
    mudou = true;
  }
  return { linha, antes, mudou, suspeitos };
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
      const chave = chaveTexto(p?._id);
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
    const oficial = velho?.fonte === "zernio";
    if (oficial && Number(velho.total) === total) continue;
    gravar.push({
      ...(velho || {}),
      data, // o dia a que o total se refere, também para o número anotado
      total,
      fonte: "zernio",
      // o que estava anotado à mão fica guardado, mesmo quando é igual
      ...(velho && !oficial && velho.manual == null ? { manual: velho.total, conferido: hoje } : {}),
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
