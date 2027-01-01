# 5K Project

A Metrics subsection that tracks LinkedIn followers from 585 (2026-12-29) to 5,000 (2027-12-31). Calculations are in `src/core/projeto5k.ts`, the screen in `src/app/projeto5k.js`.

## Data

- The existing `seguidores` collection. The screen only reads it.
- Settings in `config/projeto5k`: baseline, period, goal, time zone and curve versions. Written on first open, only if missing.
- Quarterly revisions add a version (`revisarMetas`). Version 1 is the original plan. There is no revision screen yet.

## Rules

- A reading with `fonte: "zernio"` is official; without a source it is manual. Calculations use official ones. A manual one is used only for a period with no official reading, and is labelled.
- Missing is "unavailable", never zero. Nothing is interpolated: gaps over 14 days have no line in the chart.
- Monthly growth needs a reading in the month and in the previous one (the baseline for January).
- A month below goal counts as missed only with a reading in its last 3 days; otherwise "no closing reading".
- Official data older than 7 days is flagged as stale.
- Days left include today. The day is the one in America/Sao_Paulo.

## Projections

7, 14 and 30 day windows: change between the oldest reading inside the window and the current one, same origin, covering at least 80% of it. The pace is repeated until 12-31. It is an estimate, not a guarantee. The observed pace is that of the longest available window.

## Limits

- Manual entries keep only the day, not the time.
- The configured curve is for 2027.

## Rollback

Republish the previous artifact version. `config/projeto5k` stays in the database and the old version ignores it.

Per-post comparison and the D+1, D+7 and D+28 snapshots are described in [historico.md](historico.md).
