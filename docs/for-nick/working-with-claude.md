# Working with Claude Code on this repo

Context for future Claude Code sessions: how Nick likes to work, and what earlier sessions
learned. The first half is addressed to Claude; "How to use this file" at the end is for Nick.

---

## How Nick likes to work

- **New to Claude Code, experienced with Claude chat.** Explain what each step does and why,
  before doing it. Nick has said he likes the verbose, narrated style. Keep it.
- **Plan first on anything big.** Before a multi-step change, state the plan and wait for
  critique ("give me a stated plan to critique before running"). Small, clear requests can just
  be done.
- **Diagnose, then fix.** When something fails, explain the cause before changing code. When
  asked "should I do X?", say if there is a better option (for example: when the anonymizer
  failed on every seed, the fix was the algorithm, not retrying more seeds).
- **Push back when something is off.** Flag stale files, wrong assumptions and side effects,
  even when not asked.
- **Record decisions in the repo.** Architecture and process decisions go into the docs and get
  committed, so later sessions inherit them. Don't leave them only in chat.
- **Small commits, one concern each.** Nick reviews diffs. Commit when asked, or as part of a
  plan he approved. Never push without asking.
- **Tidy names.** No `_old` / `_new` / `final2`. Name files by what they are (for example
  `fall-2026-v1.js`, `fall-2026-v2.js`).
- **Permission modes.** Nick uses manual mode while learning and switches to auto for large,
  mechanical work. In manual mode, denying a prompt and then typing a correction is the normal
  way to change a proposed edit.

## Privacy: how the real data is handled

- **Claude never reads the private data folder** or any file with real advisor names. Nick was
  advised against it, and the workflow is built around that rule.
- Real data reaches Claude only as **name-free output**: Nick runs `tools/anonymize.html`
  locally and shares its report and the synthetic fixture it produces.
- Before Nick pastes an error message or log, check it could not contain names. The
  anonymizer's own reports are designed to be safe; raw browser errors are not.
- Don't copy any real-data text (even name-free step sentences) into committed files. Invent
  examples instead.
- Before committing a new fixture, read every distinct string in it and run the privacy guard.
- **Run the real-name check before a push when** there is a reasonable chance real names could appear: text Nick wrote or pasted (help
  text, docs, examples), anything copied or derived from the real files (a new fixture, error
  messages, step text), or a change to the anonymizer. Not for text Claude wrote from scratch,
  which cannot contain names it has never seen.
  Nick's call (2026-12-01): run it when there is a real chance of names, not out of habit. The
  check is `scripts/prepare-name-check.sh`, then "Check for real names" in
  `tools/anonymize.html`; it found a real name in inherited help text before the first push.
  Nick shares only its "safe to share" summary.
- **If a real name is found, don't ask for it.** Locate the line by position (file, line number),
  have Nick edit the words himself, and move or compare lines through files and scripts that never
  print them. Nick offered to just tell Claude the names; transcripts are saved on disk, so this way
  is better. See `docs/for-nick/privacy.md` for the one time it happened.

## Things learned about the project

- **Two synthetic fixtures** live in `test/fixtures/`. v1 came from a stale file and reproduces
  the documented real-run planner numbers. v2 is from the up-to-date file, with John Barry Hall
  seated. See `docs/for-claude/planner.md`.
- **`test.html` compares the legacy app and the new app side by side** on both fixtures and
  requires identical output. It was shown to catch deliberate breakage.
- **Serve with caching off when testing.** `python3 -m http.server` let the browser reuse stale
  files, so a test run once passed against old code. Use `python3 scripts/serve.py` (same server,
  `Cache-Control: no-store`; port 8000, or pass another). Claude's browser pane runs it on
  port 8001 via `.claude/launch.json`, so no old cache entries from 8000 apply.
- **The default seat layout** comes from `data/ASM_seat_layout.json` (see `docs/for-claude/decisions.md`,
  Architecture). Nick wants one file he can update when his colleague asks for different default rooms.
  Year files keep their own copy of the layout. See `docs/for-nick/changing-default-seats.md`.
- **A two-person advisory** is written with a slash ("Name/Name") when one advisor is leaving
  mid-year. It is one advisory with one label.
- **macOS blocks Claude Code from `~/Downloads`.** Have Nick move files into the repo (for
  example `test/fixtures/`) instead.
- **`scratch/` in the repo (git-ignored) is for passing files back and forth:** printouts Claude
  generates for Nick, and marked-up PDFs Nick hands back. Never committed.
- **The app is live** at https://nzufelt.github.io/asm_seater/ (GitHub Pages, from `main`).
  **Until Nick declares a stable v1, work on `main`** and push only when he asks (pushing
  publishes). After v1: work on `dev`, and merge `dev` into `main` only when he says to publish.
  (`dev` was created 2026-12-01 and set aside the same day: "we're not yet to a stable v1".)
  Pushing `main` publishes. GitHub's login is Nick's: a classic token with `repo` scope, in his keychain
  (a fine-grained token got 403). See `docs/for-nick/publishing.md`.
- **Docs are split by audience:** `docs/for-nick/` holds plain-language guides,
  `docs/for-claude/` holds technical docs.

---

## How to use this file (for Nick)

Claude Code doesn't have chat "projects". Instead it reads instruction files at the start of
every session:

| File | Applies to | Shared? |
|---|---|---|
| `CLAUDE.md` in the repo | this project | yes, committed |
| `~/.claude/CLAUDE.md` | every project on your Mac | no, just you |
| auto memory (`~/.claude/projects/…/memory/`) | this project | no; Claude writes it itself |

Pick one of these:

1. **Recommended: import this file from the project's `CLAUDE.md`.** Add this line anywhere in
   `CLAUDE.md`:

   ```
   @docs/for-nick/working-with-claude.md
   ```

   Every session then loads it. It lives in the repo, so it is versioned, and you can ask
   Claude to update it as you go ("add to working-with-claude.md that…").
2. **For habits you want in every project**, copy "How Nick likes to work" into
   `~/.claude/CLAUDE.md`, which may not exist yet.
3. **Starting fresh elsewhere:** paste the file or attach it with `@` in your first message.

Keep it current: when you correct Claude or settle a preference, ask for the change to go here
rather than only into memory, so you can read and edit it yourself.
