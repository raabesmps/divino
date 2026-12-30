# Arquitetura

[English](en/architecture.md)

```mermaid
flowchart LR
  F[Fontes: e-mail, agenda, GitHub, web] --> A[Agentes agendados]
  A -->|gravam o resultado| B[(Banco do painel)]
  B --> T[Tela]
  T -->|pedido| M[Muricy]
  M -->|proposta| V{Validação em código}
  V -->|erro legível| M
  V --> R[Revisão na tela]
  R -->|clique| G[Google Agenda]
```

## Partes

| Pasta | Papel |
| --- | --- |
| `src/core` | Regras puras em TypeScript: agenda, propostas, vagas, tempo e custos, cópia, plano B e o prompt da Muricy |
| `src/app` | A tela. Usa `src/core`, não repete as regras |
| `src/demo` | Dados inventados, versões de mentira do banco, dos conectores e da IA, e a tradução para o inglês |
| `evals` | Casos da Muricy, corretor e executor |
| `scripts/construir.mjs` | Gera um HTML único, para a demonstração (português ou inglês) ou para o painel privado |

O mesmo código gera todas as versões. A diferença é o arquivo de configuração: `config/demo.json` é público, e o meu fica em `privado/`, fora do Git.

## Na produção

O painel é um artefato privado do Claude. O ambiente fornece banco, conectores e acesso ao modelo por `claude.use(...)`. Os agentes são tarefas agendadas: cada uma abre uma sessão nova, lê a fonte, grava no banco e registra a execução. Na demonstração, `src/demo/claude.ts` faz o papel desse ambiente na memória do navegador.

## Caminho de um pedido

1. "Marca academia quinta às 18h."
2. A Muricy lê a agenda com `ver_agenda`. Os ids lidos ficam registrados.
3. Ela chama `propor_mudancas`. O código recusa id que não foi lido, data impossível ou escrita na agenda secundária, e devolve um erro que ela consegue corrigir.
4. A tela mostra o que muda e os choques.
5. Só o clique em "Gravar na agenda" chama o Google.
