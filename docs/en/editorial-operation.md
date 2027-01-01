# Editorial operation (E4)

[Português](../operacao-editorial.md)

Planning, production, approval and follow-up inside the screens that already existed. Rules live in
[`src/core/editorial.ts`](../../src/core/editorial.ts), screens in [`src/app/editorial.js`](../../src/app/editorial.js).

## Where it is

| Screen | What it does |
|---|---|
| Pauta · Calendar | Week and month, now with planned items (◇), experiments (⚗), milestones (★) and cancelled ones (✕) |
| Pauta · Year | All 12 months, filtered by status, pillar, channel and experiment |
| Pauta · Production | What is pending, by stage, with the missing materials |
| Pauta · Experiments | Several experiments and the monthly plan, which can be revised |
| Radar · Idea bank | Ideas with identifier, pillar, format, channel, priority and suggested date |
| Post editor | Stage, pillar, series, planned time, materials, postpone and cancel |

## Stages and approval

Idea → Selected → In production → Technical review → Visual production → Awaiting approval → Approved →
Scheduled → Published, plus Postponed and Cancelled (both need a reason).

- The stored states are the same as before. Stages before approval are one extra field.
- No stage change approves, schedules or publishes. Only the post buttons do that.
- A scheduled post cannot be postponed or cancelled here: cancel the schedule first.
- Changing the text, first comment, Medium or dev.to text after approval sends the post back to draft.
  For a scheduled post, the LinkedIn text and comment count.
- An idea that became a draft follows the draft's stage.

Planning is not scheduling. A post scheduled directly in Zernio, with no post in the dashboard, shows as
an **external schedule** (↗) with date, time, source and identifier. It is read only: nothing is created
or changed from it. If the query fails, the calendar says it could not check.

## Materials

Portuguese and English versions, first comment, links and numbering are checked in the post itself.
Cover, GIF, diagrams, images, accessible description, sources and reviews are marked by the reviewer.
Each category has its required items: mini lessons need a GIF or a teaching diagram plus a description;
technical articles need a cover, inner images or diagrams and alt text; content with an English version
needs image text in each language. A required item is waived only with a written reason. Posts already
scheduled or published with no marks are not checked afterwards. A post with something missing shows as
incomplete; approval is not blocked, but it says what is missing.

## Experiments

The earlier experiment is shown from `config/experimento`, with no migration and no result filled in.
Numbers use the same age (D+7), keep organic, paid, mixed and unknown apart, and show a median only with
5 or more measured posts. An observed difference is not a cause. Metric rows are linked by
`rascunho_id`, then by the created post id (`zernio_post_id`) or the LinkedIn number; conflicting
identification is left out and counted.

## Data

New collection `experimentos`, new document `config/editorial`, and optional fields on `ideias`,
`topicos` and `rascunhos`. Nothing is migrated or rewritten. The import contract did not change.

## Rollback

Republish the previous version of the artifact. The old dashboard ignores the new fields and collection.
Download a backup first: the old version does not include `experimentos` in backups.
