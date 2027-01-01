# Divino Agentes Clube

[English version](README.en.md)

**Um estudo de arquitetura e de decisões com agentes de IA, em cima de um problema real: a minha semana.**

Nove agentes pesquisam, leem e organizam. Quem decide sou eu: nada vai para a agenda ou para as redes sem um clique meu. Este repositório mostra o que a IA pode fazer sozinha, onde o código a segura e o que acontece quando algo cai.

**[Abrir a demonstração](https://raabesmps.github.io/divino/)** · [As 10 decisões](docs/decisoes/README.md) · [Arquitetura](docs/arquitetura.md) · [O que já tem prova](docs/medicao.md) · [Operação editorial](docs/operacao-editorial.md) · [Operação estratégica](docs/operacao-estrategica.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/hoje-escuro.png">
  <img alt="Tela Hoje do Divino, com a saudação, a agenda do dia e a lista do que precisa de atenção" src="docs/imagens/hoje-claro.png">
</picture>

## O problema

Minha semana estava espalhada: duas agendas, e-mails de vaga, posts para escrever, repositórios parados. Eu gastava energia lembrando de olhar cada lugar. O Divino junta tudo e responde a uma pergunta: o que precisa de mim hoje?

Dar esse trabalho a agentes traz outra pergunta, e é ela que guia o projeto: **quanto dá para confiar neles?** Um compromisso inventado ou uma entrevista apagada custa mais do que o tempo economizado.

## Como funciona

**1. Os agentes agendados trabalham sozinhos** e deixam o resultado no painel. Fora dele, só fazem o que está na ficha de cada um, como marcar e arquivar e-mails ou preencher uma planilha.

```mermaid
flowchart LR
  F[E-mail, agenda,<br>GitHub e web] --> A[Agentes<br>agendados] --> B[(Banco do<br>painel)] --> T[Tela]
```

**2. Mudar a agenda exige duas travas:** a conferência do código e o meu clique.

```mermaid
flowchart LR
  P[Meu pedido] --> M[Muricy propõe]
  M --> V{Código<br>confere}
  V -->|erro| M
  V -->|ok| R[Eu reviso]
  R -->|clique| G[Google<br>Agenda]
```

O passo a passo está na [arquitetura](docs/arquitetura.md).

## Três decisões que explicam o projeto

### 1. A IA propõe e uma pessoa aprova

A ferramenta que a Muricy recebe não grava nada: só monta uma lista. Gravar é um botão, em outro trecho do código.

- **O que custa:** um passo a mais em todo pedido, até nos óbvios.
- **Veja na demonstração:** em Agenda, peça "marca treino amanhã às 15h". Ela avisa que bate com uma entrevista e espera você decidir.

### 2. Regra que pode ser código não fica só no prompt

O prompt orienta, mas um modelo pode errar. Id inventado, data impossível e escrita na agenda só de leitura são recusados em código. Choque de horário aparece como aviso, porque às vezes ele é de propósito.

- **O que custa:** algumas regras existem duas vezes, no prompt e no código.
- **Veja no código:** [`propostas.ts`](src/core/propostas.ts) e os [testes do que a IA não consegue fazer passar](tests/core/propostas.test.ts).

### 3. O plano B não disfarça a falha

Se o modelo cai, o painel tenta outro. Se não adiantar, oferece levar o pedido para uma IA diferente, com a mesma conferência na volta. Se a agenda cai, aparece a última cópia, com a data dela.

- **O que custa:** mais estados de tela para manter e testar.
- **Veja na demonstração:** marque "Derrubar a IA" ou "Derrubar a agenda", no topo.

As outras sete, como a agenda de entrevistas ser só leitura e medir o tempo dos agentes em vez de inventar um custo, estão em [Decisões](docs/decisoes/README.md).

## A equipe

Cada agente tem um trabalho e um limite. Os nomes homenageiam personagens de *Avenida Brasil*.

| Agente | Cuida de | Não pode |
| --- | --- | --- |
| **Muricy** | Agenda: conversa, aponta choques e propõe mudanças | Gravar sem aprovação |
| **Nina** | Vagas: lê os e-mails, atualiza candidaturas e deixa respostas prontas | Enviar e-mail |
| **Max** | Pautas: traz para o painel as que outro agente escreveu | Escrever no repositório de pautas, publicar |
| **Débora** | Shows de comédia | Comprar ingresso |
| **Jorginho** | Saúde dos repositórios | Fazer commit, abrir issue ou PR |
| **Suelen** | Eventos e hackathons | Fazer inscrição |
| **Lucinda** | Voluntariado | Fazer inscrição |
| **Cadinho** | Métricas de conteúdo | Publicar |
| **Nilo** | Faxina da caixa de entrada | Apagar de vez |

O que cada um lê, grava e decide sozinho está na [ficha dos agentes](docs/agentes.md).

## O que já tem prova e o que não tem

| Pergunta | Estado |
| --- | --- |
| As regras funcionam? | Sim: 267 testes |
| A tela funciona nas duas línguas, no computador e no celular? | Sim: 60 testes no navegador |
| A Muricy entende os pedidos? | **Ainda não sei.** Os 24 casos estão prontos, mas não rodaram contra um modelo |
| Quanto cada agente trabalha por semana? | Medido: execuções e minutos, pelo relógio da plataforma |
| Quanto custa por mês? | **Não dá para medir.** Testei em 30/12/2026: as tarefas agendadas não informam os tokens gastos |
| Economiza tempo? | **Ainda não medi.** O protocolo está escrito |

Os métodos estão em [Medição](docs/medicao.md), e os riscos que ainda dependem de confiança, em [Segurança](docs/seguranca.md).

## Limites conhecidos

- A demonstração usa uma pessoa inventada e respostas roteirizadas, sem IA. Ela prova a tela, a conferência e o plano B, não a qualidade do modelo.
- O painel de verdade roda dentro do Claude, como artefato privado. Este repositório não instala os agentes nem conecta as suas contas.
- O meu painel tem uma tela a mais, um planner pessoal. O encaixe dela está aqui (`src/demo/extra.js`), mas a tela fica fora do Git.
- As regras estão em TypeScript, com testes. A tela ainda é um arquivo grande em JavaScript, [`app.js`](src/app/app.js), e dividi-lo é a próxima dívida a pagar.

## Como foi feito

Com o Claude. Eu defini o problema, as regras, os limites e o visual, e ele escreveu a maior parte do código.

## Rodar

Precisa de Node 22 ou mais novo.

```bash
npm ci
npm run demo      # constrói e abre em http://127.0.0.1:4173
npm test          # regras
npx playwright install chromium && npm run test:tela
```

A avaliação da Muricy chama a API da Anthropic e custa dinheiro: `ANTHROPIC_API_KEY=... npm run avaliar`.

## Licença

Código sob [MIT](LICENSE). As ilustrações em `src/arte` e as capturas de tela não entram nessa licença: [todos os direitos reservados](src/arte/LICENCA.md).
