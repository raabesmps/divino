import { diasEntre, fundirHistorico, iso, somarDias } from "../core";

/** Tudo aqui é inventado: pessoa, empresas, números, notícias e endereços. As datas acompanham o dia de hoje. */
type Doc = { id: string } & Record<string, unknown>;
const hoje = iso(new Date());
const d = (n: number) => somarDias(hoje, n);
const semana = (dia: string) => somarDias(dia, -((new Date(`${dia}T12:00:00`).getDay() + 6) % 7));
const url = (p: string) => `https://example.com/${p}`;
/** Uma leitura por semana desde o fim de 2026 e as quatro mais recentes, todas marcadas como sintéticas. */
function seguidoresInventados(): Doc[] {
  const leitura = (dia: string, total: number): Doc => ({ id: dia, data: dia, total, fonte: "zernio", sintetico: true });
  const recentes = [21, 14, 7, 1].map((n, i) => leitura(d(-n), 1180 + i * 23));
  const antigas: Doc[] = [];
  const primeira = d(-28);
  const semanas = Math.floor(diasEntre("2026-12-29", primeira) / 7);
  for (let i = 0; i <= semanas; i++)
    antigas.push(leitura(somarDias("2026-12-29", i * 7), 590 + Math.round((i * 560) / (semanas || 1))));
  return [...antigas, ...recentes];
}

const post = (id: string, titulo: string, categoria: string, status: string, dia: string, hora: string, texto: string): Doc => ({
  id,
  titulo,
  categoria,
  status,
  dia_sugerido: dia,
  semana: semana(dia),
  criado: d(-4),
  linkedin: texto,
  primeiro_comentario: "",
  ...(status === "rascunho" ? {} : { agendar_data: dia, agendar_hora: hora }),
});
const vaga = (id: string, empresa: string, cargo: string, tecnologias: string, fit: number, mais: object = {}): Doc => ({
  id,
  empresa,
  cargo,
  tecnologias,
  fit,
  status: "avaliar",
  analisada: d(-1),
  local: "Brasil",
  modalidade: "remoto",
  origem: "Boletim",
  link: url(`vagas/${id}`),
  resumo: "Vaga inventada para a demonstração.",
  ...mais,
});
const metrica = (n: number, i: number): Doc => {
  const titulo = ["Fila não é bala de prata", "Meu primeiro plugin", "Código legado também ensina", "Testes que me salvaram"][
    i % 4
  ];
  const base = 420 + ((i * 337) % 900);
  return {
    id: `m${i}`,
    titulo,
    categoria: ["novidade", "artigo", "projeto", "espontânea"][i % 4],
    subtipo: i % 4 === 3 ? "humor" : "",
    formato: i % 2 ? "imagem" : "texto",
    data: d(-n),
    hora: ["08:30", "12:15", "18:00"][i % 3],
    impressoes: base,
    alcance: Math.round(base * 0.71),
    seguidores_novos: i % 5,
    reacoes: Math.round(base * 0.03),
    comentarios: 2 + (i % 6),
    reposts: i % 3,
    salvamentos: 1 + (i % 4),
    envios: i % 2,
    url: url(`posts/${i}`),
    // cenários da comparação: confirmado orgânico, impulsionado, só anúncio e sem confirmação
    ...(i % 4 === 0 ? { impulso: "não impulsionado" } : {}),
    ...(i === 5
      ? {
          patrocinado: "sim",
          impulso: "impulsionado",
          gasto: 30,
          ads_origem: "relatório de anúncios",
          ads_impressoes: 800,
          ads_cliques: 12,
        }
      : {}),
    ...(i === 9 ? { impulso: "só anúncio" } : {}),
  };
};

/** Séries diárias sintéticas, passando pela mesma regra do painel real. */
function historicosInventados(): Doc[] {
  const agora = new Date();
  return Array.from({ length: 16 }, (_, i) => metrica(2 + i * 4, i)).flatMap((linha, i) => {
    // m6 fica sem coleta (erro simulado) e m7 ainda não foi lido
    if (i === 6 || i === 7) return [];
    const total = Number(linha.impressoes);
    const dias = Object.fromEntries(
      [1, 2, 3, 5, 7, 10, 14, 21, 28]
        // m3 só tem série a partir do décimo dia e m4 não tem o sétimo
        .filter((n) => !(i === 3 && n < 10) && !(i === 4 && n === 7))
        .map((n) => {
          const parte = Math.min(1, 0.35 + Math.log10(n + 1) * 0.45);
          const v = (x: unknown) => Math.round(Number(x) * parte);
          return [
            somarDias(String(linha.data), n),
            [
              v(total),
              v(linha.alcance),
              v(linha.seguidores_novos),
              // m2 tem dados parciais
              i === 2 ? null : v(linha.reacoes),
              v(linha.comentarios),
              v(linha.reposts),
              v(linha.salvamentos),
              0,
              v(total * 0.01),
            ],
          ];
        }),
    );
    const h = fundirHistorico(
      undefined,
      { id: linha.id, zernio_id: `sintetico-${i}`, data: String(linha.data), hora: String(linha.hora) },
      { api: "sintético", atrasada: false, dias },
      agora,
    )!;
    return [{ id: linha.id, ...h, sintetico: true }];
  });
}
const run = (agente: string, n: number, hora: string, resumo: string, duracao_s?: number): Doc => ({
  id: `x-${agente}-${d(-n)}-${hora.replace(":", "")}`,
  agente,
  quando: d(-n),
  hora,
  status: "ok",
  itens: 3,
  resumo,
  ...(duracao_s ? { duracao_s } : {}),
});
/** Tempo das rodadas de uma semana: hora de início e segundos. */
const rodadas = (...l: [number, number][]) => Object.fromEntries(l.map(([n, s]) => [`${d(-n)}T10:00:00Z`, s]));

export const dados: Record<string, Doc[]> = {
  topicos: [
    {
      id: "t1",
      titulo: "Exemplo: guia novo sobre filas em PHP",
      categoria: "backend",
      fonte: "Blog fictício",
      url: url("filas"),
      publicado: d(-1),
      criado: d(-1),
      relevancia: 5,
      status: "novo",
      resumo: "Resumo curto que o agente escreveria depois de ler a fonte.",
      porque: "Conversa com o seu projeto de filas.",
    },
    {
      id: "t2",
      titulo: "Exemplo: o que muda na nova versão do framework",
      categoria: "backend",
      fonte: "Revista fictícia",
      url: url("versao"),
      publicado: d(-2),
      criado: d(-2),
      relevancia: 4,
      status: "novo",
      resumo: "Lista das mudanças que quebram código antigo.",
      porque: "Você mantém dois projetos na versão anterior.",
    },
    {
      id: "t3",
      titulo: "Exemplo: avaliando agentes sem adivinhação",
      categoria: "IA",
      fonte: "Blog fictício",
      url: url("avaliar"),
      publicado: d(-6),
      criado: d(-6),
      relevancia: 4,
      status: "salvo",
      resumo: "Como montar uma lista de casos com resposta esperada.",
    },
  ],
  ideias: [
    {
      id: "i1",
      titulo: "Exemplo: livro sobre mapas imaginários",
      tipo: "livros",
      status: "novo",
      criado: d(-2),
      publicado: d(-3),
      fonte: "Caderno fictício",
      url: url("mapas"),
      resumo: "Serve de gancho para falar de documentação.",
    },
    {
      id: "i2",
      titulo: "Exemplo: por que reuniões viram e-mail",
      tipo: "humor",
      status: "novo",
      criado: d(-1),
      resumo: "Cena do cotidiano que rende um post curto.",
    },
  ],
  projetos: [
    {
      id: "p1",
      repo: "fila-de-pao",
      url: url("fila-de-pao"),
      veredito: "virar case",
      motivo: "Tem problema claro, testes e demo.",
      falta: ["gravar um GIF curto"],
      readme: "ok",
      descricao: "sim",
      ultimo_commit: d(-3),
      commits_7d: 6,
      saude_em: d(-2),
      status: "novo",
    },
    {
      id: "p2",
      repo: "agenda-da-vila",
      url: url("agenda-da-vila"),
      veredito: "finalizar",
      motivo: "Falta só o deploy e a tela de erro.",
      falta: ["deploy", "README com capturas"],
      readme: "incompleto",
      descricao: "sim",
      ultimo_commit: d(-9),
      saude_em: d(-2),
      status: "novo",
    },
    {
      id: "p3",
      repo: "estudos-node",
      url: url("estudos-node"),
      veredito: "manter privado",
      motivo: "São exercícios de curso.",
      falta: [],
      readme: "sem README",
      descricao: "não",
      ultimo_commit: d(-40),
      saude_em: d(-2),
      status: "novo",
    },
  ],
  rascunhos: [
    post(
      "r1",
      "O bug que só aparecia na sexta",
      "novidade",
      "agendado",
      d(1),
      "12:15",
      "Toda sexta, 17h, a mesma fila travava.\n\nE eu jurando que era o café.",
    ),
    post(
      "r2",
      "Como escolhi a fila do meu projeto",
      "artigo",
      "aprovado",
      d(2),
      "08:30",
      "Comparei duas opções e fiquei com a mais sem graça.\n\nExplico por quê.",
    ),
    post(
      "r3",
      "Bastidores da Fila de Pão",
      "projeto",
      "rascunho",
      d(3),
      "18:00",
      "O projeto nasceu numa padaria cheia.\n\n[conta aqui: o que você percebeu na fila]",
    ),
    {
      ...post("r4", "Espontânea A", "espontânea", "rascunho", d(2), "", "Meu commit mais honesto do ano: 'agora vai (não foi)'."),
      opcao: "1",
      subtipo: "humor",
    },
    {
      ...post(
        "r5",
        "Espontânea B",
        "espontânea",
        "rascunho",
        d(2),
        "",
        "Documentação é um bilhete pra você mesma daqui a seis meses.",
      ),
      opcao: "2",
      subtipo: "reflexão",
    },
  ],
  voluntariado: [
    {
      id: "v1",
      org: "Instituto Fictício Farol",
      acao: "Mentoria de programação para iniciantes",
      status: "aberta",
      modalidade: "remoto",
      setor: "Tecnologia",
      area: "ensino",
      prazo: d(12),
      url: url("farol"),
      resumo: "Duas horas por semana.",
      verificado: d(-2),
      criado: d(-2),
    },
    {
      id: "v2",
      org: "Biblioteca Fictícia da Vila",
      acao: "Contação de histórias",
      status: "a confirmar",
      modalidade: "presencial",
      local: "Porto Alegre",
      setor: "Outros setores",
      area: "cultura",
      url: url("biblioteca"),
      resumo: "Sábados de manhã.",
      verificado: d(-2),
      criado: d(-2),
    },
  ],
  eventos: [
    {
      id: "e1",
      nome: "Encontro Fictício de PHP",
      tipo: "Evento",
      data_inicio: d(9),
      data_fim: d(9),
      prazo: d(5),
      pago: "Gratuito",
      status: "Confirmado",
      prioridade: "Alta",
      formato: "presencial",
      local: "Porto Alegre",
      site: url("encontro"),
      stack: "PHP",
      meu_status: "",
    },
    {
      id: "e2",
      nome: "Hackathon Inventado da Mobilidade",
      tipo: "Hackathon",
      data_inicio: d(20),
      data_fim: d(22),
      prazo: d(14),
      pago: "Gratuito",
      status: "Confirmado",
      prioridade: "Média",
      formato: "online",
      site: url("hackathon"),
      stack: "livre",
      premio: "a confirmar",
      meu_status: "",
    },
  ],
  metricas: Array.from({ length: 16 }, (_, i) => metrica(2 + i * 4, i)),
  notas: [
    {
      id: "n1",
      texto: "Falar do dia em que o teste pegou o erro antes de mim.",
      tags: "post, testes",
      fixada: "sim",
      criado: d(-1),
    },
  ],
  execucoes: [
    run("Agenda", 0, "07:10", "1 compromisso novo e 1 choque encontrado"),
    run("Vagas e respostas", 0, "07:40", "4 vagas novas e 1 empresa esperando resposta", 190),
    run("Agenda", 1, "07:10", "Nada mudou"),
    ...[1, 2, 3, 4, 5, 6].flatMap((n) => [
      run("Vagas e respostas", n, "07:40", n % 2 ? "2 vagas novas" : "Nada novo nos e-mails.", n % 2 ? 84 : 58),
      run("Vagas e respostas", n, "14:10", "Nada novo nos e-mails.", 52),
    ]),
    run("Agenda", 3, "07:10", "Nada mudou"),
    run("Comédia", 2, "11:00", "3 shows conferidos"),
    run("Saúde dos projetos", 2, "14:43", "3 repositórios conferidos"),
    run("Pautas do Boletim", 3, "10:00", "7 pautas da semana"),
    run("Voluntariado", 3, "17:00", "2 oportunidades conferidas"),
  ],
  insights: [],
  config: [
    {
      id: "coleta_historico",
      quando: new Date().toISOString(),
      gravados: 14,
      restantes: 1,
      falhas: { m6: { n: 1, em: new Date().toISOString(), erro: "Falha simulada do Zernio." } },
    },
    {
      id: "agenda_novidades",
      quando: hoje,
      rodada: `${hoje}-demo`,
      visto: "",
      itens: [
        {
          tipo: "atencao",
          titulo: "Entrevista e aula no mesmo horário",
          data: d(1),
          hora: "15:00",
          nota: "A entrevista está na agenda secundária.",
        },
      ],
    },
    {
      id: "tempos",
      rodadas: {
        "demo-agenda": rodadas([0, 97], [1, 88], [3, 91]),
        "demo-comedia": rodadas([2, 52]),
        "demo-projetos": rodadas([2, 236]),
        "demo-pautas": rodadas([3, 101]),
        "demo-domingo": rodadas([3, 127]),
      },
    },
    { id: "zernio_sync", quando: new Date(Date.now() - 36e5).toISOString() },
    {
      id: "zernio_saude",
      conexao: {
        conferido: new Date(Date.now() - 36e5).toISOString(),
        expira: new Date(Date.now() + 45 * 864e5).toISOString(),
        valida: true,
        precisaReconectar: false,
      },
      seguidores: "",
    },
    {
      id: "estilo",
      vocabulario: ["Frases curtas."],
      estrutura: ["Começa por uma cena."],
      honestidade: ["Só conta o que aconteceu."],
      teste_final: [],
    },
  ],
  seguidores: seguidoresInventados(),
  historico: historicosInventados(),
  compromissos: [],
  vagas: [
    vaga("aurora", "Aurora Fictícia", "Desenvolvedora PHP Laravel", "PHP, Laravel, Vue.js", 91),
    vaga("nuvem", "Nuvem Inventada", "Full Stack Developer", "Node.js, React, TypeScript", 74),
    vaga("lagoa", "Lagoa Imaginária", "AI Engineer", "Python, LLM", 63, { origem: "Outra fonte", link: "" }),
    vaga("trilha", "Trilha Faz de Conta", "php-backend-engineer", "PHP, Symfony", 82),
    vaga("ponte", "Ponte Fictícia", "Backend Developer", "PHP, Laravel", 88, {
      status: "em_processo",
      candidatada_em: d(-8),
      resposta_em: hoje,
      resposta_status: "responder",
      resposta_idioma: "português",
      detalhe: "Confirmar o horário da conversa",
      resposta_texto: "Oi! Obrigada pelo retorno.\nTerça às 10h funciona bem pra mim.",
    }),
    vaga("serra", "Serra Inventada", "Desenvolvedora Vue", "Vue.js, Nuxt", 86, { status: "candidatada", candidatada_em: d(-12) }),
    vaga("maré", "Maré de Mentira", "Desenvolvedora Backend", "PHP", 71, { status: "candidatada", candidatada_em: d(-45) }),
  ],
  shows: [
    {
      id: "s1",
      artista: "Comediante Inventada",
      data: d(10),
      hora: "21:00",
      cidade: "Porto Alegre",
      local: "Teatro Fictício",
      link: url("show1"),
      meu_status: "",
      visto_em: d(-2),
    },
    {
      id: "s2",
      artista: "Dupla de Mentira",
      data: d(24),
      hora: "20:00",
      cidade: "Canoas",
      local: "Casa Imaginária",
      link: url("show2"),
      meu_status: "",
      visto_em: d(-2),
    },
  ],
};

export interface EventoDemo {
  id: string;
  summary: string;
  start: object;
  end: object;
  colorId?: string;
  location?: string;
  status: string;
}
export const evento = (id: string, summary: string, dia: string, de: string, ate: string, colorId = ""): EventoDemo => ({
  id,
  summary,
  colorId,
  status: "confirmed",
  start: { dateTime: `${dia}T${de}:00` },
  end: { dateTime: `${dia}T${ate}:00` },
});

/** Uma semana cheia antes e depois de hoje, para a agenda nunca abrir vazia, seja qual for o dia da visita. */
const fixos: [number, string, string, string, string][] = [
  [-6, "[FÍSICO] 🏋️ Academia", "07:00", "08:00", "6"],
  [-6, "[ESTUDO] 📚 Aula de Node", "19:00", "20:30", "7"],
  [-5, "[PROJETO] 🛠️ Fila de Pão", "14:00", "17:00", "3"],
  [-4, "[FÍSICO] 🏋️ Academia", "07:00", "08:00", "6"],
  [-3, "[ESTUDO] 📚 Aula de Node", "15:00", "16:30", "7"],
  [-2, "[FÍSICO] 🏋️ Academia", "07:00", "08:00", "6"],
  [-2, "[CARREIRA] 🚀 Revisar currículo", "09:30", "10:30", "9"],
  [-1, "[PROJETO] 🛠️ Fila de Pão", "14:00", "17:00", "3"],
  [0, "[FÍSICO] 🏋️ Academia", "07:00", "08:00", "6"],
  [0, "[ESTUDO] 📚 Aula de Node", "19:00", "20:30", "7"],
  [1, "[ESTUDO] 📚 Aula de Node", "15:00", "16:30", "7"],
  [2, "[SAÚDE] 🩺 Dentista", "10:00", "11:00", "2"],
  [3, "[FÍSICO] 🏋️ Academia", "07:00", "08:00", "6"],
  [3, "[PROJETO] 🛠️ Fila de Pão", "14:00", "17:00", "3"],
  [4, "[PESSOAL] 💖 Almoço em família", "12:00", "14:00", "11"],
  [5, "[CARREIRA] 🚀 Revisar currículo", "09:30", "10:30", "9"],
  [6, "[FÍSICO] 🏋️ Academia", "07:00", "08:00", "6"],
  [7, "[ESTUDO] 📚 Aula de Node", "19:00", "20:30", "7"],
  [8, "[PROJETO] 🛠️ Fila de Pão", "14:00", "17:00", "3"],
  [9, "[FÍSICO] 🏋️ Academia", "07:00", "08:00", "6"],
  [11, "[ESTUDO] 📚 Aula de Node", "15:00", "16:30", "7"],
  [12, "[FÍSICO] 🏋️ Academia", "07:00", "08:00", "6"],
];
export const agendaOficial: EventoDemo[] = fixos.map(([n, titulo, de, ate, cor], i) =>
  evento(`a${i}`, titulo, d(n), de, ate, cor),
);

/** O painel converte esta agenda para o horário de São Paulo, então ela precisa dizer de onde é. Sem isso, a entrevista anda para quem abre de outro país. */
const deSaoPaulo = (e: EventoDemo): EventoDemo => {
  const fuso = (x: object) => ({ dateTime: `${(x as { dateTime: string }).dateTime}-03:00` });
  return { ...e, start: fuso(e.start), end: fuso(e.end) };
};
export const agendaEntrevistas: EventoDemo[] = [
  evento("b1", "Entrevista com a Ponte Fictícia", d(1), "15:30", "16:15"),
  evento("b2", "Papo com a Aurora Fictícia", d(5), "11:00", "11:30"),
].map(deSaoPaulo);

/** A cópia que a ronda da manhã guarda. É ela que aparece quando a agenda está fora do ar. */
const guardar = (agenda: string) => (e: EventoDemo) => ({
  id: e.id,
  titulo: e.summary,
  inicio: (e.start as { dateTime: string }).dateTime.slice(0, 16),
  fim: (e.end as { dateTime: string }).dateTime.slice(0, 16),
  agenda,
});
dados.config.push({
  id: "agenda_snapshot",
  lido_em: new Date(`${hoje}T07:13:00-03:00`).toISOString(),
  ate: d(15),
  itens: [...agendaOficial.map(guardar("oficial")), ...agendaEntrevistas.map(guardar("Entrevistas"))],
});

// Operação editorial: tudo sintético, só para a demonstração.
dados.ideias!.push(
  {
    id: "banco1",
    codigo: "I-0001",
    titulo: "Exemplo: como uma fila evita cobrança em dobro",
    resumo: "Mini-aula inventada para mostrar o banco de ideias.",
    tipo: "mercado",
    status: "novo",
    etapa: "selecionada",
    pilar: "Mini-aulas técnicas",
    categoria: "mini-aula",
    formato: "carrossel",
    canal: "linkedin",
    idioma: "pt",
    prioridade: "alta",
    serie: "Exemplo de série",
    dia_sugerido: d(3),
    hora_planejada: "08:30",
    criado: d(-1),
  },
  {
    id: "banco2",
    codigo: "I-0002",
    titulo: "Exemplo: o que um devlog pode contar",
    resumo: "Outra ideia inventada.",
    tipo: "mercado",
    status: "novo",
    etapa: "ideia",
    pilar: "Projetos autorais e construção em público",
    prioridade: "média",
    dia_sugerido: d(9),
    criado: d(-1),
  },
);
dados.recomendacoes = [
  {
    id: "exemplo",
    data: d(-3),
    acao: "Exemplo: repetir a abertura com pergunta",
    fundamentacao: "Exemplo inventado para a demonstração.",
    indicadores: "engajamento em D+7",
    limitacoes: "amostra pequena",
    prioridade: "média",
    responsavel: "Raabe",
    situacao: "proposta",
    decisao: "",
  },
];
dados.perfil = [
  {
    id: "headline",
    status: "melhorar",
    prioridade: "alta",
    observacao: "Exemplo: deixar o posicionamento mais claro.",
    ultima_verificacao: d(-7),
    proxima_revisao: d(21),
    historico: [{ em: d(-7), status: "melhorar", observacao: "Exemplo: deixar o posicionamento mais claro." }],
  },
];
dados.experimentos = [
  {
    id: "exemplo",
    titulo: "Exemplo: abrir com pergunta",
    hipotese: "Abrir com uma pergunta aumenta os comentários.",
    inicio: d(-20),
    fim: d(10),
    variavel: "Estilo de abertura",
    indicador: "impressoes",
    posts: ["r1", "r2"],
  },
];

dados.importacoes = [
  {
    id: "exemplo",
    quando: d(-4),
    origem: "agente",
    commit: "abc1234",
    novos: 5,
    repetidos: 12,
    atualizados: 1,
    invalidos: 0,
  },
];
(dados.config ??= []).push({ id: "reconciliacao_importacao", vinculos: {}, substituidos: {} });
dados.conflitos = [
  {
    id: "muse-exemplo",
    doc_id: "muse-exemplo",
    colecao: "topicos",
    arquivo: "pautas/exemplo.json",
    status: "aberto",
    campos: [{ campo: "resumo", painel: "Texto de exemplo no painel.", github: "Texto de exemplo corrigido." }],
  },
];
(dados.topicos ??= []).push({
  id: "muse-exemplo",
  categoria: "Muse · novidade",
  status: "novo",
  titulo: "Pauta de exemplo com mudança no GitHub",
  resumo: "Texto de exemplo no painel.",
  criado: d(-4),
  semana: d(-4),
});
