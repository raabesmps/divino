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

D+1, D+7 and D+28 are the value on `publication date (America/Sao_Paulo) + n`. They are stored only once that UTC day is over and present in the series. The latest total stays in the metrics row. A missing day is never replaced by a neighbour, by the current reading or by zero.

## Dates and time zone

The series dates are assumed to be UTC; Zernio does not confirm it. D+1 is the total on the day after publishing, **not a 24-hour measurement**: under that assumption it covers at most about 21 to 45 hours, depending on the publishing time. Posts published from 20:00 São Paulo time on are flagged as near the day change, on screen and in the summary.

## Revisions

A captured snapshot or series day is never rewritten. A later change at the source adds an entry to `revisoes` (snapshot) or `correcoes` (day). The current value gets its quality recalculated, with the API and date of the revision, and the daily chart shows both the current and the captured value. Zero impressions after a number is treated as a suspect reading.

## Storage

Collection `historico`, one document per post: source ids, publication date, up to 35 days of series with corrections, the three snapshots with revisions, first day covered and last reading. `config/coleta_historico` holds the last run: saved, unchanged, contended, blocked, queue and errors.

## Lease

Nothing is written without the document lease (`ref.acquire`, 30 s): acquire, reread, merge, renew, write. Outcomes: saved, unchanged, contended (left for next time), lease unavailable (history collection stops and the block is shown) and error, including a read served from cache.

Checked on 1 January 2027 in the real Claude environment, in a separate test artifact with its own database and the panel's runtime contract (0.2.99) and access rule (admin only): `acquire` exists and creates no document; another holder is refused while it is valid; the same holder renews; it survives a write and a failed write, and a failed write changes nothing; it expires; in six simultaneous races only one side won each. Across two tabs (contract 0.2.114) the second was refused, then served after expiry.

Limits: the lease is **cooperative** (a write without it is accepted) and there are no transactions. It protects the panel's own tabs from each other. The simultaneous races ran within one tab.

## Collection

Part of the normal sync, at most 10 posts at a time: posts with a due milestone (looked for during 7 days), then **one final reread** per post on the first sync 35 days after publishing. After that nothing is looked up automatically; **Check Zernio again** in the post detail runs one query at any time. No scheduled task.

## Distribution and ads

Organic only when confirmed as not boosted; boosted is mixed; paid means manually declared ad-only; everything else is unknown. Declaring ad-only does not turn post totals into ad metrics. CTR and cost per paid click use only the ad fields, and only when **Source of the ad numbers** is filled in.

## Indicators and sample

Interactions = reactions + comments + shares + saves. A missing or zero denominator means unavailable. A median needs **five values of that indicator**, and the summary reports each `n`. Organic, mixed and unknown are computed apart; only organic counts as organic performance. Ad posts are left out of the medians of post totals.

## First sync after publishing

1. Download a backup and note the row counts.
2. Publish (only with approval) and open a single tab.
3. Click **Refresh from Zernio** once and wait.
4. In Compare, check the footer: saved, errors, queue and no block.
5. Check three posts against Zernio, read only: a recent one, one with D+7 and the oldest.
6. Repeat while there is a queue (about three runs, as of 1 January 2027).
7. Download another backup and confirm nothing disappeared.

Stop on a lease block, repeated errors or a mismatched number.

## Rollback

Republish the previous artifact version (`1798824294-6dea`). It ignores the `historico` collection and the new fields, and its form keeps them. Deleting the collection is a separate, approved action.
