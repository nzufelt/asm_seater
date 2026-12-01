# ASM Seating Builder

A browser-only tool that builds the all-school-meeting seating chart for Phillips Academy
and prints the pew cards, alpha list and poster map. No server, no API calls, no LLM at
runtime. It is Claude-built, not Claude-powered.

## For Claude Code

`CLAUDE.md` holds the working instructions loaded every session. The docs below are read on
demand, not all at once.

## File naming

Anything prefixed `NICK CONSUME` is a one-time instruction sheet for Nick and should be
deleted once acted on. Everything else belongs in the repo.

## What is in this bundle

- `legacy/index.html` — the working single-file app as of this handoff. Frozen reference.
- `data/` — the room layout only. Name-free, safe to commit.
- `NICK CONSUME - private-data/` — the real seating files. **These never go in the repo.**
- `docs/` — everything needed to work on this without the original chat. `for-nick/` holds
  owner guides, `for-claude/` the technical docs; `docs/README.md` indexes both.

## Read the docs in this order

1. `docs/for-claude/domain-model.md` — what an advisory, area, row, plan and version actually are.
2. `docs/for-claude/file-formats.md` — the JSON and CSV shapes, with a worked example.
3. `docs/for-claude/planner.md` — the batch planner: how it works, its cost metric, and the bug that must be fixed.
4. `docs/for-claude/decisions.md` — choices already made and why, so they are not relitigated.
5. `docs/for-claude/backlog.md` — the feature list, with requirements already settled.
6. `docs/for-claude/open-questions.md` — deferred concerns and their triggers. Do not act on these.
7. `docs/for-nick/privacy.md` — **read before the first push.** What may and may not be committed.

## The one-line summary of state

The app works and is in real use, split into ES modules and live at
https://nzufelt.github.io/asm_seater/ (see `docs/for-claude/decisions.md`, Architecture). The lower-rotation feature is badly broken (see
`docs/for-claude/planner.md`) and is the only correctness bug. Everything else on the backlog is additive.
