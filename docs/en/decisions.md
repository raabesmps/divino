# Decisions

[Português](../decisoes/README.md)

Short records: the context, the choice and what it costs.

## 1. The AI proposes and a person approves

**Context.** The calendar mixes appointments, health and interviews. A silent mistake costs more than a click.
**Decision.** Muricy's tool does not save: it only builds a list. Saving is a button, in a different piece of code.
**Cost.** Every request takes one more step, even the obvious ones.

## 2. A rule that can be code does not live only in the prompt

**Context.** The prompt says not to book over an interview, but a model can get it wrong.
**Decision.** Clashes, dates, ids and calendar permissions are checked in `src/core`, with tests.
**Cost.** Some rules exist twice: in the prompt as guidance, and in code as a guarantee.

## 3. The second calendar is read only

**Context.** That is where interview invitations land.
**Decision.** Divino reads both and writes to one.
**Cost.** Moving an interview is still manual.

## 4. One owner per data source

**Context.** Two agents writing post ideas caused repetition and conflict.
**Decision.** One agent writes to the repository, the others read.
**Cost.** Edits made on the dashboard do not go back to the repository.

## 5. A plan B that does not hide the failure

**Context.** Models and calendars go down.
**Decision.** Try another model only for temporary failures. Then offer copy and paste into a different AI, with the same validation. An old calendar shows the date of its copy. Usage limits and missing permissions do not trigger a retry.
**Cost.** More screen states to maintain and test.

## 6. No token cost, so measure time

**Context.** I wanted to know which agent weighs the most. The pilot on 30 December 2026 failed: a scheduled task has no access to the tokens it used.
**Decision.** Do not estimate cost. The dashboard stores the start and end of each agent's last run, as reported by the platform, and adds them up per week. An agent that runs several times a day logs its own duration. A run that takes over twice the average gets a warning.
**Cost.** Time is not money: a quick agent may read a lot of text. And since the platform reports only the last run, one may go untimed if the dashboard is not opened before the next. When that happens, it says how many were timed.

## 7. A demo with no real AI

**Context.** A public demo with an exposed key would invite cost and abuse. Using my own data was never an option.
**Decision.** A made-up person, fake connectors and scripted answers, with a notice on screen. Validation and approval are the real ones.
**Cost.** The demo proves the interface and the rules, not the quality of the model. That is what the evaluation is for.

## 8. Evaluation graded by rules

**Context.** Using another model as a judge adds cost and one more source of error.
**Decision.** Each case states the expected changes. The grader compares what is missing and what is extra.
**Cost.** Tone and warmth are not measured, and the text checks are simple.

## 9. A single HTML file, no framework

**Context.** The dashboard started as an artifact, which is a single page.
**Decision.** Keep the interface in plain JavaScript and move the rules to TypeScript.
**Cost.** The interface file got big. Splitting it is the next debt to pay.

## 10. English as a layer over the demo

**Context.** The dashboard is used in Portuguese, but the case needs to be readable in English.
**Decision.** Translate the text on screen from a table, without touching stored values. A test fails if any demo screen shows untranslated text.
**Cost.** Every new sentence needs a line in the table, and a rarely seen message may still slip through.

## 11. Zernio rules in one place, still on v1

**Context.** Zernio moves its default endpoint to v2 on 7 March 2027, and the collector lived in the interface file with no tests.
**Decision.** Move tool names, identifiers, pagination and numbers to `src/core/zernio.ts`. Write no v2 reader without a real response to check it against.
**Cost.** The migration is still pending.

## 12. When in doubt, do not link the post

**Context.** Matching by date could put one post's numbers on another's row when two went out the same day.
**Decision.** Match by date only when there is one post and one unlinked row.
**Cost.** A row typed by hand may end up duplicated and need fixing.

## 13. 5K Project with no filled-in data

**Context.** Tracking the road to 5,000 followers needs goals, results and projections on one screen.
**Decision.** Stay on the `seguidores` and `config` collections, calculate in `src/core/projeto5k.ts` and show missing data as unavailable, with no interpolation.
**Cost.** Weeks without a reading stay empty, and projections only appear after a few days of data.

## 14. Snapshots come from the daily series, not from the current reading

D+1, D+7 and D+28 are stored only with that day's value in the source series. If the day is missing, the post has no number. Filling it with the current reading would give a complete and false history.

## 15. One history document per post, written under a lease

The database has no transactions. One document per snapshot would avoid the lease but multiply documents and backups; one per post, with a short lease and a reread, keeps the original untouched.
