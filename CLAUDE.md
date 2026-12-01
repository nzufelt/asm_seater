# ASM Seating Builder — working instructions

A browser-only static app. No build step yet, no framework, no runtime dependencies, no API
calls. Vanilla ES modules and one CSS file. Keep it that way unless there is a reason.

## Never commit real seating data

Advisor surnames must not enter this repository or its history. The real files live outside
the repo, in a shared folder. `.gitignore` covers them by pattern; `scripts/check-no-names.sh`
is the actual guard — run it before any commit that touches data or docs.

Safe to commit: `data/asm_seat_layout.json` (rooms only), everything in `docs/`, the app
itself. Examples in docs and help text use invented names — keep it that way.

If real names ever land in a commit, say so immediately rather than trying to rewrite history.

## Commands

```
python3 -m http.server 8000      # serve locally; ES modules do not load from file://
open http://localhost:8000/test.html   # planner regression checks, in the browser
scripts/check-no-names.sh        # privacy guard
```

No Node, no npm, no build step, no package.json. Tests are a plain HTML page that imports the
modules and prints pass/fail. Keep it that way — the owner does not run a toolchain, and
GitHub Pages serves these files as they are.

## What proves a change

`test.html` runs the planner against the known-good numbers in `docs/planner.md`. Any change to `src/planner.js`,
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
  is frozen. This is a rejected write, not a weighted cost — see `docs/planner.md` for why
  that distinction is the whole fix.

## Working style here

- Small commits, one concern each. The owner reviews diffs rather than descriptions.
- Do not refactor adjacent code while fixing something. Say what you noticed instead.
- When a constraint cannot be satisfied, report it. Do not silently relax it — a previous
  version of the planner did exactly that and corrupted a term's seating.

## Where things are explained

`docs/domain-model.md`, `docs/file-formats.md`, `docs/planner.md`, `docs/decisions.md`,
`docs/privacy.md`, `docs/backlog.md`, `docs/open-questions.md`. Read what the task needs; do
not load them all.
