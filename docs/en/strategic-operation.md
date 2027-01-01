# Project 5K strategic operation

Found under **Metrics → Project 5K**. Rules live in `src/core/avaliacoes.ts` and are deterministic: a missing value is “unavailable”, never zero.

- Reviews: 12 Jan 2027 (partial), 26 Jan 2027 (28-day cycle), then every 14 days (7 to 92); quarterly at the end of each quarter. Finalizing needs confirmation and a closed period. A finalized review never changes; a revision creates the next version.
- Organic, paid, mixed and unknown results are never added together. Medians compare the D+7 age and need five values.
- Ad-only posts have no aggregate totals; ad impressions, clicks and spend come only from the ad fields. Totals describe the publication cohort as read, and marks after the cut-off date are left out.
- Reports: daily, weekly, biweekly and quarterly, as JSON or Markdown, without post text, tokens or backups.
- Profile checklist and recommendations are records only: nothing changes LinkedIn, the calendar, goals, schedules or spend.
- New collections `avaliacoes`, `recomendacoes`, `perfil` and documents `config/avaliacoes`, `config/cadinho` are part of backup and restore.
- The Sunday reading prompt: [docs/prompt-cadinho.md](../prompt-cadinho.md).
