[Versão em português](../historico.md)

# Per-post history

The **Compare** tab in Metrics. Rules in `src/core/historico.ts`, screen in `src/app/historico.js`.

## What the source provides

Checked on 1 January 2027 with three real posts, read only:

- `metrics_get_post_metrics` (v2 shape) answers through the current connector's `call_tool`. The series is daily and **cumulative**.
- Some days are missing in the middle of a series.
- For the oldest post tested, the series starts on 1 December 2026 although it was published on 13 November. Milestones before that cannot be recovered.
- The time zone of the dates is not documented. They are treated as UTC days.
- Sends are not provided. Clicks were zero in every post checked.

## Snapshots

D+1, D+7 and D+28 are the value on `publication date (America/Sao_Paulo) + n`. They are stored only once that UTC day is over and present in the series. D+1 is not exactly 24 hours. The latest total stays in the metrics row. A missing day is never replaced by a neighbour, by the current reading or by zero.

## Storage

Collection `historico`, one document per post: source ids, publication date, up to 35 days of series, the three snapshots, revisions, first day covered and last reading. `config/coleta_historico` holds the last run. A stored snapshot is never rewritten; a later change at the source becomes a revision. Each write takes a short lease and rereads the document first.

## Collection

Part of the normal sync, at most 10 posts at a time, only those with a due milestone. No scheduled task is needed because the daily series stays at the source.

## Distribution and indicators

A post is organic only when confirmed as not boosted; boosted is mixed; ad-only is paid; everything else is unknown. Ad metrics are kept apart and never added to or subtracted from post totals. Interactions = reactions + comments + shares + saves. A missing or zero denominator means unavailable. Groups with fewer than 5 posts are flagged as small samples.

## Rollback

Republish the previous artifact version. The new collection and fields are ignored by it.
