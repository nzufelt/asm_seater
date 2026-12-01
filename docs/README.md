# Docs

Two audiences, two folders.

## `for-nick/` — how to run and look after the tool

Plain-language guides for the owner. No code knowledge assumed.

- `privacy.md` — what may and may not go into the repository, and why.
- `changing-default-seats.md` — how to change the room layout the app starts from.
- `publishing.md` — the live site, what pushing does, and what to check before and after.
- `working-with-claude.md` — how Nick likes to work with Claude Code; loaded every session.

## `for-claude/` — how the tool works, for whoever changes the code

Read by Claude Code (and by any developer). Dense and technical on purpose.

- `domain-model.md` — what an advisory, area, row, plan and version actually are.
- `file-formats.md` — the JSON and CSV shapes.
- `planner.md` — the batch planner, its cost metric, and the known-good numbers.
- `decisions.md` — choices already made, so they are not relitigated.
- `migration-plan.md` — the split into modules and the deploy. Delete when done.
- `backlog.md` — the feature list, with requirements settled.
- `open-questions.md` — deferred concerns and their triggers.

A guide that both audiences need lives in `for-nick/`, written plainly; the technical detail
behind it goes in `for-claude/` and links back.
