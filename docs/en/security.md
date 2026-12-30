# Security and privacy

[Português](../seguranca.md)

| Risk | What protects against it |
| --- | --- |
| Malicious text in an email, page or invitation | Treated as data in the prompts; agents with limited writes; calendar changes only on click |
| The AI making up an event | Only ids read in that session are accepted |
| Writing to the wrong calendar | Changes to the second calendar are rejected in code |
| Outside content breaking the page | Text is escaped; links must be `https` |
| Losing data | Two alternating backups, every 7 days, plus file export |
| Runaway spending | Monitoring only: the dashboard shows runs and minutes per week, flags a run that strays from the average, and each agent can be switched off there. There is no automatic limit |
| Leaking personal data in this repository | Private configuration outside Git and an automatic search for personal patterns in CI |

## What still relies on trust

- "Treat it as data" is an instruction to the model, not a guarantee. The guarantee is the click before anything is saved to the calendar.
- The write limits of the scheduled tasks live in their prompts. The connector's technical permission is broader.
- The automatic backup lives in the same database. It protects against mistakes, not against losing the database. That is what the export is for.

Found a problem? Open a private report under the repository's **Security** tab.
