# ASM Seating Builder — working instructions

A browser-only static app. No build step yet, no framework, no runtime dependencies, no API
calls. Vanilla ES modules and one CSS file. Keep it that way unless there is a reason.

## Never commit real seating data

Advisor surnames must not enter this repository or its history. The real files live outside
the repo, in a shared folder. `.gitignore` covers them by pattern; `scripts/check-no-names.sh`
is the actual guard — run it before any commit that touches data or docs.

Safe to commit: `data/ASM_seat_layout.json` (rooms only), everything in `docs/`, the app
itself. Examples in docs and help text use invented names — keep it that way.

If real names ever land in a commit, say so immediately rather than trying to rewrite history.

## Commands

```
python3 -m http.server 8000      # serve locally; ES modules do not load from file://
python3 scripts/serve.py         # same, caching off: use this for test.html, or it may run stale files
open http://localhost:8000/test.html   # planner regression checks, in the browser
scripts/check-no-names.sh        # privacy guard
```

No Node, no npm, no build step, no package.json. Tests are a plain HTML page that imports the
modules and prints pass/fail. Keep it that way — the owner does not run a toolchain, and
GitHub Pages serves these files as they are.

## What proves a change

`test.html` runs the planner against the known-good numbers in `docs/for-claude/planner.md`. Any change to `src/planner.js`,
`src/layout.js` or the card builders must be checked against them before you report done.
`legacy/index.html` is a frozen copy of the working app and is the oracle for the module split.

## Boundaries you cannot infer from the code

- An **advisory is a group of advisees**; the advisor's name is a label. Renaming moves nobody.
  Never treat a rename as creating or destroying an advisory.
- **Counts include the advisor.**
- `12th/PG` is deliberately one grade value, not two.
- Snapshots in version history are **full copies, not diffs**. Keep it that way; it is what
  makes revert and delete-a-middle-version simple.
- The **lower rotation may only write seats held by 10th-grade advisories.** Every other seat
  is frozen. This is a rejected write, not a weighted cost — see `docs/for-claude/planner.md` for why
  that distinction is the whole fix.

## Working style here

How Nick likes to work, the privacy workflow, and what earlier sessions learned (keep it current):

@docs/for-nick/working-with-claude.md

- Small commits, one concern each. The owner reviews diffs rather than descriptions.
- Do not refactor adjacent code while fixing something. Say what you noticed instead.
- When a constraint cannot be satisfied, report it. Do not silently relax it — a previous
  version of the planner did exactly that and corrupted a term's seating.

## Where things are explained

`docs/README.md` indexes everything. Technical docs are in `docs/for-claude/` (domain-model,
file-formats, planner, decisions, migration-plan, backlog, open-questions). Owner-facing guides
are in `docs/for-nick/` (privacy, changing-default-seats, publishing, working-with-claude); keep those in plain language, and
update them when a change alters what the owner does. Read what the task needs; do not load
them all.
