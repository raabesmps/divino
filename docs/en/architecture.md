# Architecture

[Português](../arquitetura.md)

```mermaid
flowchart LR
  F[Sources: email, calendar, GitHub, web] --> A[Scheduled agents]
  A -->|write only to the dashboard| B[(Dashboard database)]
  B --> T[Interface]
  T -->|request| M[Muricy]
  M -->|proposal| V{Validation in code}
  V -->|readable error| M
  V --> R[Review on screen]
  R -->|click| G[Google Calendar]
```

## Parts

| Folder | Role |
| --- | --- |
| `src/core` | Pure rules in TypeScript: calendar, proposals, jobs, costs, backup, fallback and Muricy's prompt |
| `src/app` | The interface. It uses `src/core` instead of repeating rules |
| `src/demo` | Made-up data, fake database, connectors and AI, and the English translation |
| `evals` | Muricy's cases, grader and runner |
| `scripts/construir.mjs` | Builds a single HTML file, for the demo (Portuguese or English) or for the private dashboard |

The same code produces every version. The difference is the configuration file: `config/demo.json` is public, and mine lives in `privado/`, outside Git. Code and comments are in Portuguese.

## In production

The dashboard is a private Claude artifact. The environment provides the database, connectors and model access through `claude.use(...)`. The agents are scheduled tasks: each one opens a new session, reads its source, writes to the database and logs the run. In the demo, `src/demo/claude.ts` plays that part in the browser's memory.

## The path of a request

1. "Book the gym on Thursday at 6pm."
2. Muricy reads the calendar with `ver_agenda` (view calendar). The ids it read are recorded.
3. It calls `propor_mudancas` (propose changes). The code rejects ids that were never read, impossible dates and writes to the second calendar, and returns an error the model can fix.
4. The screen shows what will change and any clashes.
5. Only a click on "Save to calendar" calls Google.
