# Decisions already made

Settled. Do not relitigate without a reason.

## Product

- **No LLM at runtime.** The tool is standalone HTML. Claude built it; Claude does not run it.
- **The tool is the source of truth**, not the old paper map. The map was migration input.
- Nothing is saved to a server. Work lives in a file the user owns.

## Data

- An **advisory is the group of advisees**; the advisor's name is a label on top. Renaming is
  therefore free and moves nobody. This is how sabbatical handovers are modeled, including the
  real case where one advisor’s name moved onto a different advisory.
- **Counts include the advisor.**
- **Grades are a list.** `12th/PG` is one value on purpose.
- **Seat-level assignment**, not ordered blocks. Position along the pew falls out for free.
- **Snapshots, not diffs.** Full copies make revert, delete-a-middle-version, and
  start-a-new-line-from-an-old-point all trivial.

## Interaction

- A **click on an occupied seat selects that advisory**; only a drag paints. A single click
  never overwrites anyone.
- Removing a seat takes the **blank nearest the end** first and shifts the rest along.
- Edit-mode controls sit left of the seats with reserved headroom so they never move under
  the cursor.

## Visual

- **Grade colors from the Andover palette**: 12th/PG PA Blue, 11th Orange Accent, 10th Green
  Accent, 9th Abbot Blue, mixed Yellow. 11th and 9th were swapped away from the brand's
  obvious pairing because Abbot Blue next to PA Blue was unreadable. A dot pattern was tried
  first and abandoned.
- Within a grade, each advisory takes the shade **furthest in lightness from every neighbor
  already placed** (in-row and stacked), inside a controlled band so names stay readable on
  every color. Every run is outlined.
- **CMYK output was dropped.** Browsers emit RGB PDFs; there is no way to specify CMYK from
  HTML. If true separations are ever needed, that is a designer's job from the PDF.
- Printing requires `print-color-adjust: exact` or Chrome drops every background.

## Things that bit us, so they are now rules

- Flex items shrink by default — pin `flex: 0 0 auto` on seat blocks or wide rooms clip.
- `box-sizing: border-box` everywhere, or bordered empty seats are 2px wider than filled ones.
- A centered flex row that overflows pushes content off **both** edges, and the left half is
  unreachable. Use `width: max-content; min-width: 100%`.
- Column widths are shared only between bands with the same column set.
- CSV needs a UTF-8 BOM for Excel.

## Architecture (module split and deploy, done 2026-12-01)

Recorded from the migration plan, which was deleted once both were done. Its full step-by-step
record is in git history (`git log -- docs/for-claude/migration-plan.md`).

- **No build step, ever, without a reason.** Vanilla ES modules served as they are. No Node,
  npm or package.json; Nick runs no toolchain and GitHub Pages serves the files unchanged
  (`.nojekyll` stops Pages running Jekyll over them).
- **Layout.** `index.html` is markup only; `styles/app.css`; modules in `src/`: `main` (entry),
  `util`, `state`, `colors`, `layout`, `cards`, `alphalist`, `printmap`, `planner`, `versions`,
  `sidebar`, `seatmap`, `ui`, `help` (the help text, one exported string).
- **Shared mutable state lives in `state.js` behind setters.** An ES module cannot assign another
  module's binding, so a variable written from more than one module is declared in `state.js`
  with a one-line setter (`setSel`, `setMode`, `setCurVenue`, …); everyone else reads it directly.
  A variable written in one module lives in that module. Follow this for new shared state.
- **Only `main.js` runs code at load time,** in legacy's original order, ending with `boot()`.
  Load-time listeners owned by a module are wrapped in an `init…()` function there (`initPainting`,
  `initWire`, `initModal`) that `main.js` calls. Everything else is declarations, so import
  cycles are safe. Keep top-level initialisers free of other modules' bindings.
- **The default layout is `data/ASM_seat_layout.json`,** imported as a JSON module in `state.js`.
  `freshState` deep-copies it: the import is one shared object, and editing a new document must
  not edit the default. Year files carry their own layout.
- **`legacy/index.html` is the oracle.** `test.html` runs it and the new app side by side on the
  synthetic fixtures and requires identical output (planner, cards byte for byte, alpha list,
  printed map, rendered page, dialogs, 19 interactions). When a change alters output on purpose,
  record an explicit exception in `test.html` with the reason; never loosen a comparison silently.
  Exception so far: the start-up page is compared only while legacy's layout equals the data file.
- **Serve tests with `scripts/serve.py`** (caching off). `python3 -m http.server` once let a test
  run pass against stale files.
- **Offline use is not supported** (ES modules do not load from `file://`); see
  `open-questions.md` for the trigger to revisit.
- **Working arrangement.** The colleague uses https://nzufelt.github.io/asm_seater/ plus the
  shared data folder; over https, Save writes back to the open file and the working folder can be
  set once in Settings. One document file per academic year; versions live inside it.
