# Measurement

[Português](../medicao.md)

What is proven and what is not. Updated on 30 December 2026.

| Question | How it is measured | Status |
| --- | --- | --- |
| Do the rules work? | `npm test` | 254 tests passing |
| Does the interface open without errors, in both languages, on desktop and mobile? | `npm run test:tela` | 58 tests passing |
| Does Muricy understand requests? | `npm run avaliar`, 24 cases | **Not yet run against a model** |
| How much does each agent work per week? | Start and end of each run, in [`tempo.ts`](../../src/core/tempo.ts) | Measuring since 30 December 2026 |
| How much does it cost per month? | Tokens per run | **Not measured.** The pilot failed on 30 December 2026: a scheduled task has no access to the token count |
| Does it save time? | Protocol below | **Not measured yet** |

## Protocol: time spent planning the week

1. **Before.** Two weeks planning the calendar by hand. Log the minutes and how many clashes got through.
2. **After.** Two weeks with Muricy, same log, including review time.
3. Compare the medians, and publish what got worse too.

With one person and four weeks, the result tells my experience. It does not prove it works for everyone.

## Reading the evaluation

- Run it at least 3 times (`VEZES=3`), because model answers vary.
- Publish the model, date, score per theme and failed cases.
- The dashboard uses the default model of the Claude environment, which may differ from the one picked for the evaluation.
