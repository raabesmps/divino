# Divino Agentes Clube

[Versão em português](README.md)

A personal dashboard run by a team of agents. They research, read and organize; **I make the calls**. Nothing reaches my calendar or social media without a click from me.

**[Open the demo](https://raabesmps.github.io/divino/)** (in Portuguese). No login, a fictional person, scripted answers and no real AI behind it. The demo shares its interface and rules with my private dashboard.

## What is worth reading

- **The AI proposes, code verifies.** Every calendar change goes through [`propostas.ts`](src/core/propostas.ts), which blocks made-up ids, impossible dates and writes to the read-only calendar, and flags time clashes.
- **Layered fallback.** Another model first, then copy and paste into a different AI with the same validation, and the last saved copy of the calendar when Google is down. Try the "Derrubar" (take down) switches in the demo.
- **Visible cost.** Measured and estimated usage are kept apart. A model with no known price shows up as unmeasured, never as zero.
- **Agent evaluation.** 24 requests with expected outcomes, graded by rules. See its [current status](docs/medicao.md) (Portuguese).

## Run it

Requires Node 22 or newer.

```bash
npm ci
npm run demo      # http://127.0.0.1:4173
npm test
```

## Known limits

- The real dashboard runs inside Claude as a private artifact. This repository does not install the agents or connect your accounts.
- `src/app/app.js` is one large JavaScript file that grew with use. The rules already live in `src/core`, typed and tested. The interface does not yet.
- It was built with Claude: I defined the problem, rules, limits and visual direction, and Claude wrote most of the code.

Code is [MIT](LICENSE). Illustrations and screenshots are [all rights reserved](src/arte/LICENCA.md).
