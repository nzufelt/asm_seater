# ASM Seating Builder

A browser-only tool that builds the all-school-meeting seating chart for Phillips Academy
and prints the pew cards, alpha list and poster map. No server, no API calls, no LLM at
runtime. It is Claude-built, not Claude-powered.

**Live:** https://nzufelt.github.io/asm_seater/ (published from `main`; new work happens on `dev`).

## State, as of December 2026

The app is in real use. It was split from one HTML file into ES modules, deployed on GitHub
Pages, and the poster map was redesigned with Nick. The lower-rotation feature is still badly
broken (see `docs/for-claude/planner.md`) and is the only known correctness bug; it is next on
the backlog. Winter 2027 was rotated by hand, so it is needed before spring.

## What is where

- `index.html`, `styles/app.css`, `src/` — the app. How it is organised:
  `docs/for-claude/decisions.md`, "Architecture".
- `data/ASM_seat_layout.json` — the default rooms. No names; the single source of truth.
- `test.html` — the regression checks: the app against the frozen original, on synthetic data.
- `test/fixtures/` — synthetic copies of real seating files: invented names, real shapes.
- `legacy/index.html` — the original single-file app, frozen. The oracle for `test.html`.
- `tools/anonymize.html` — turns real files into synthetic fixtures, and checks the repo for real
  names. Runs locally, offline.
- `scripts/` — the privacy guard (a pre-commit hook), the no-cache test server, and the
  real-name check's text gatherer.
- `docs/` — everything needed to work on this. `for-nick/` holds owner guides, `for-claude/` the
  technical docs; `docs/README.md` indexes both.
- `scratch/`, `name-check/` — local working files, never committed.

**Real seating files never go in this repo.** They live in a shared folder outside it; see
`docs/for-nick/privacy.md`.

## For Claude Code

`CLAUDE.md` holds the working instructions loaded every session, and imports
`docs/for-nick/working-with-claude.md`. Read the rest on demand, roughly in this order:

1. `docs/for-claude/domain-model.md` — what an advisory, area, row, plan and version actually are.
2. `docs/for-claude/file-formats.md` — the JSON and CSV shapes, with a worked example.
3. `docs/for-claude/planner.md` — the batch planner: how it works, its cost metric, and the bug that must be fixed.
4. `docs/for-claude/decisions.md` — choices already made and why, including the architecture.
5. `docs/for-claude/backlog.md` — the feature list, in Nick's order.
6. `docs/for-claude/open-questions.md` — deferred concerns and their triggers. Do not act on these.
7. `docs/for-nick/privacy.md` — what may and may not be committed, and why.
