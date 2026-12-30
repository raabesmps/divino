# Divino Agentes Clube

[Versão em português](README.md)

A personal dashboard run by a team of agents. They research, read and organize; **I make the calls**. Nothing reaches my calendar or social media without a click from me.

**[Open the demo](https://raabesmps.github.io/divino/en/)**. No login, a fictional person, scripted answers and no real AI behind it. The demo shares its interface and rules with my private dashboard.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/today-dark.png">
  <img alt="Divino's Today screen, with a greeting, the day's calendar and a list of what needs attention" src="docs/imagens/today-light.png">
</picture>

## The problem

My week was scattered: two calendars, job emails, posts to write, idle repositories. I spent energy just remembering to check each place. Divino brings it together and answers one question: what needs me today?

## The team

The names pay homage to characters from the Brazilian soap opera *Avenida Brasil*.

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

Each one's profile is in [docs/en/agents.md](docs/en/agents.md).

## What is worth reading

- **The AI proposes, code verifies.** Every calendar change goes through [`propostas.ts`](src/core/propostas.ts), which blocks made-up ids, impossible dates and writes to the read-only calendar, and flags time clashes.
- **Layered fallback.** Another model first, then copy and paste into a different AI with the same validation, and the last saved copy of the calendar when Google is down. Try the "Take down" switches in the demo.
- **Visible cost.** Measured and estimated usage are kept apart. A model with no known price shows up as unmeasured, never as zero.
- **Agent evaluation.** 24 requests with expected outcomes, graded by rules. See its [current status](docs/en/measurement.md).

## Run it

Requires Node 22 or newer.

```bash
npm ci
npm run demo      # http://127.0.0.1:4173
npm test          # rules
npx playwright install chromium && npm run test:tela
```

The evaluation calls the Anthropic API and costs money: `ANTHROPIC_API_KEY=... npm run avaliar`.

## Documents

[Architecture](docs/en/architecture.md) · [Agents](docs/en/agents.md) · [Decisions](docs/en/decisions.md) · [Security](docs/en/security.md) · [Measurement](docs/en/measurement.md)

## Known limits

- Code, comments and the agents' prompts are in Portuguese. The demo and the documents are available in both languages.
- The real dashboard runs inside Claude as a private artifact. This repository does not install the agents or connect your accounts.
- `src/app/app.js` is one large JavaScript file that grew with use. The rules already live in `src/core`, typed and tested. The interface does not yet.
- It was built with Claude: I defined the problem, rules, limits and visual direction, and Claude wrote most of the code.

Code is [MIT](LICENSE). Illustrations and screenshots are [all rights reserved](src/arte/LICENCA.md).
