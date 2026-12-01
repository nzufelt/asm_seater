# ASM Seating Builder — working instructions

A browser-only static app. No build step yet, no framework, no runtime dependencies, no API
calls. Vanilla ES modules and one CSS file. Keep it that way unless there is a reason.

## Never commit real seating data

Advisor surnames must not enter this repository or its history. The real files live outside
the repo, in a shared folder. `.gitignore` covers them by pattern; `scripts/check-no-names.sh`
is the actual guard. It runs on every commit as a pre-commit hook (`scripts/install-hooks.sh`
installs it after a fresh clone). It blocks by file name and shape; it cannot see names. For that
there is the real-name check Nick runs (see `docs/for-nick/working-with-claude.md` for when).

Safe to commit: `data/ASM_seat_layout.json` (rooms only), everything in `docs/`, the app
itself. Examples in docs and help text use invented names — keep it that way.

If real names ever land in a commit, say so immediately. Rewriting history is Nick's decision,
not yours; it was done once, before the first push (see `docs/for-nick/privacy.md`).

## Commands

```
python3 -m http.server 8000      # serve locally; ES modules do not load from file://
python3 scripts/serve.py         # same, caching off: use this for test.html, or it may run stale files
open http://localhost:8000/test.html   # the regression checks, in the browser
scripts/check-no-names.sh        # privacy guard (also runs on every commit)
scripts/prepare-name-check.sh    # gathers what a push would publish, for Nick's real-name check
```

No Node, no npm, no build step, no package.json. Tests are a plain HTML page that imports the
modules and prints pass/fail. Keep it that way — the owner does not run a toolchain, and
GitHub Pages serves these files as they are.

## Branches

`main` is what GitHub Pages publishes (https://nzufelt.github.io/asm_seater/); pushing `main`
publishes. **Until Nick declares a stable v1, work on `main`**, and push only when he asks
(Nick, 2026-12-01). After v1, work moves to `dev`, and publishing means merging `dev` into `main`
(fast-forward only) when he says. See `docs/for-nick/publishing.md`.

## How the code is organised

`index.html` (markup), `styles/app.css`, and ES modules in `src/`. The rules that keep it working
(shared state behind setters in `state.js`, load-time code only in `main.js`, the default layout
from `data/ASM_seat_layout.json`) are in `docs/for-claude/decisions.md`, "Architecture". Follow
them for new code.

## What proves a change

`test.html` must stay all green. It runs the frozen original (`legacy/index.html`) and the app
side by side on the synthetic fixtures in `test/fixtures/` and requires identical output: planner,
pew cards byte for byte, alpha list, rendered page, dialogs, 19 interactions. It also checks the
planner numbers in `docs/for-claude/planner.md` and the agreed poster behaviour.

When a change alters output **on purpose**, record an explicit exception in `test.html` with the
reason and check the new behaviour instead (as for the printed map). Never loosen a comparison
silently. Show a test can fail before trusting it passing.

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
file-formats, planner, decisions, backlog, open-questions). Owner-facing guides are in
`docs/for-nick/` (privacy, changing-default-seats, publishing, working-with-claude); keep those in
plain language, and update them when a change alters what the owner does. Read what the task
needs; do not load them all. The backlog is in Nick's order of priority.
