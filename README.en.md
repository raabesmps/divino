# Divino Agentes Clube

[Versão em português](README.md)

**A study in architecture and decision-making with AI agents, built around a real problem: my week.**

Nine agents research, read and organize. I make the calls: nothing reaches my calendar or social media without a click from me. This repository shows what the AI may do alone, where code holds it back and what happens when something goes down.

**[Open the demo](https://raabesmps.github.io/divino/en/)** · [The 10 decisions](docs/en/decisions.md) · [Architecture](docs/en/architecture.md) · [What is proven so far](docs/en/measurement.md) · [Editorial operation](docs/en/editorial-operation.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/today-dark.png">
  <img alt="Divino's Today screen, with a greeting, the day's calendar and a list of what needs attention" src="docs/imagens/today-light.png">
</picture>

## The problem

My week was scattered: two calendars, job emails, posts to write, idle repositories. I spent energy just remembering to check each place. Divino brings it together and answers one question: what needs me today?

Handing that work to agents raises another question, and it is the one that drives this project: **how far can I trust them?** A made-up appointment or a deleted interview costs more than the time saved.

## How it works

**1. Scheduled agents work alone** and leave their results on the dashboard. Outside it, they only do what their profile lists, such as labelling and archiving email or filling in a spreadsheet.

```mermaid
flowchart LR
  F[Email, calendar,<br>GitHub and web] --> A[Scheduled<br>agents] --> B[(Dashboard<br>database)] --> T[Interface]
```

**2. Changing the calendar takes two locks:** the code checks and my click.

```mermaid
flowchart LR
  P[My request] --> M[Muricy proposes]
  M --> V{Code<br>checks}
  V -->|error| M
  V -->|ok| R[I review]
  R -->|click| G[Google<br>Calendar]
```

The step by step is in the [architecture](docs/en/architecture.md).

## Three decisions that explain the project

### 1. The AI proposes and a person approves

The tool Muricy gets cannot save anything: it only builds a list. Saving is a button, in a different piece of code.

- **What it costs:** one more step on every request, even the obvious ones.
- **See it in the demo:** in Calendar, ask "book the gym tomorrow at 3pm". Muricy warns that it clashes with an interview and waits for you to decide.

### 2. A rule that can be code does not live only in the prompt

The prompt guides, but a model can get it wrong. Made-up ids, impossible dates and writes to the read-only calendar are rejected in code. Time clashes show up as a warning, because sometimes they are on purpose.

- **What it costs:** some rules exist twice, in the prompt and in code.
- **See it in the code:** [`propostas.ts`](src/core/propostas.ts) and the [tests for what the AI cannot get through](tests/core/propostas.test.ts).

### 3. Plan B does not hide the failure

If the model goes down, the dashboard tries another one. If that fails, it offers to take the request to a different AI, with the same checks on the way back. If the calendar goes down, the last copy shows up with its date.

- **What it costs:** more screen states to maintain and test.
- **See it in the demo:** tick "Take the AI down" or "Take the calendar down", at the top.

The other seven, such as keeping the interview calendar read only and timing the agents instead of making up a cost, are in [Decisions](docs/en/decisions.md).

## The team

Each agent has one job and one limit. The names pay homage to characters from the Brazilian soap opera *Avenida Brasil*.

| Agent | Looks after | Cannot |
| --- | --- | --- |
| **Muricy** | Calendar: chats, spots clashes and proposes changes | Save without approval |
| **Nina** | Jobs: reads emails, updates applications and prepares replies | Send email |
| **Max** | Post ideas: brings in what another agent wrote | Write to the ideas repository, publish |
| **Débora** | Comedy shows | Buy tickets |
| **Jorginho** | Repository health | Commit, open issues or PRs |
| **Suelen** | Events and hackathons | Sign up |
| **Lucinda** | Volunteering | Sign up |
| **Cadinho** | Content metrics | Publish |
| **Nilo** | Inbox clean-up | Delete for good |

What each one reads, writes and decides alone is in the [agent profiles](docs/en/agents.md).

## What is proven and what is not

| Question | Status |
| --- | --- |
| Do the rules work? | Yes: 217 tests |
| Does the interface work in both languages, on desktop and mobile? | Yes: 50 browser tests |
| Does Muricy understand requests? | **I don't know yet.** The 24 cases are ready but have not run against a model |
| How much does each agent work per week? | Measured: runs and minutes, by the platform's clock |
| How much does it cost per month? | **Can't be measured.** I tested it on 30 December 2026: scheduled tasks don't report the tokens they use |
| Does it save time? | **Not measured yet.** The protocol is written |

The methods are in [Measurement](docs/en/measurement.md), and the risks that still rely on trust are in [Security](docs/en/security.md).

## Known limits

- The demo uses a fictional person and scripted answers, with no AI. It proves the interface, the checks and plan B, not the quality of the model.
- The real dashboard runs inside Claude as a private artifact. This repository does not install the agents or connect your accounts.
- My own dashboard has one extra screen, a personal planner. The slot for it is here (`src/demo/extra.js`), but the screen itself stays out of Git.
- The rules are in TypeScript, with tests. The interface is still one large JavaScript file, [`app.js`](src/app/app.js), and splitting it is the next debt to pay.
- Code, comments and the agents' prompts are in Portuguese. The demo and the documents are available in both languages.

## How it was built

With Claude. I defined the problem, rules, limits and visual direction, and it wrote most of the code.

## Run it

Requires Node 22 or newer.

```bash
npm ci
npm run demo      # builds and serves http://127.0.0.1:4173 (English at /en/)
npm test          # rules
npx playwright install chromium && npm run test:tela
```

Muricy's evaluation calls the Anthropic API and costs money: `ANTHROPIC_API_KEY=... npm run avaliar`.

## License

Code is [MIT](LICENSE). Illustrations and screenshots are not covered by it: [all rights reserved](src/arte/LICENCA.md).
