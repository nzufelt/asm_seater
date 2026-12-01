# Migration plan

**Audience: Claude Code.** This is the work to do in the repo, not instructions for Nick.
Steps 1, 2 and 3 change no behavior; resist the urge to fix anything while moving. Step 2b is
the one deliberate behavior change, approved by Nick, and lands as its own commit.

Delete this file once the split and deploy are done and confirmed.

## 1. Repo

```
asm_seater/
  index.html            # shell: markup, <link>, <script type="module" src="src/main.js">
  test.html             # legacy-vs-new comparison page (see step 2)
  src/
    main.js             # boot() and button wiring; the only module with top-level side effects
    util.js             # small shared helpers: esc, plural, slug, id lookups
    state.js            # S, shared UI state + setters, undo/redo, autosave, file open/save
    layout.js           # areas, rows, regions, column widths
    seatmap.js          # the working map, painting, selection
    sidebar.js          # advisory list, filters, selection card, roster CSV
    planner.js          # requests, boundary graph, chains, cycles, rotation
    versions.js         # change sets, compare, term pickers
    cards.js            # ZIP + WordprocessingML pew cards
    alphalist.js        # printable index
    printmap.js         # poster map
    colors.js           # grade palette, shade assignment
    ui.js               # modals, settings, advisory editor, make-changes window
    help.js             # help text, one exported string
  styles/app.css
  data/ASM_seat_layout.json   # the rooms; source of truth for defaults after step 2b
  test/fixtures/        # synthetic documents + scenarios, made by tools/anonymize.html
  tools/anonymize.html  # builds those fixtures from real files, locally, offline
  docs/for-claude/      # these files
  docs/for-nick/        # owner guides
  legacy/index.html     # frozen reference; never edited
```

`main.js` and `util.js` are additions to the original list: start-up and wiring need a home
that is not an unrelated module, and the helpers are used by nearly every module. Where a
legacy section has no obvious owner above, it goes to the module named in the comment.

The help text is long prose and currently lives inline. Move it to `src/help.js` as a single
exported string so it can be edited without touching logic.

### Shared mutable state

Legacy is one classic script, so any section can reassign any top-level variable. An ES module
can only reassign its own bindings; importers get a live, read-only view. So:

- A variable assigned in only one area **moves with that area** as a module-level `let`.
  Other modules import it and read it as before.
- A variable assigned from several areas (about a dozen: `S`, `sel`, `mode`, `curVenue`,
  `armed`, `fileName`, `fileHandle`, `compareDoc`, `dirty`, `SZ`, `showLabels`, `dirHandle`,
  `dirName`, `activePlan`, …) **lives in `state.js` with a setter**: `sel = x` becomes
  `setSel(x)`. Reads are unchanged, so the diff stays small and reviewable.
- Watch for locals that shadow a global (e.g. `const dirty = new Set()` inside `planBatch`).
  Those stay as they are.

Circular imports are fine: everything is function declarations, which are hoisted. Only
`main.js` runs code at load time, and it is imported last.

### Strict mode

Modules are always strict; the legacy script is not. Before moving anything, run a scratch copy
of legacy with `"use strict"` against both fixtures and the UI, and fix only what that surfaces
(typically an assignment to an undeclared variable). Each fix is its own commit, stated as such.

### Embedded data

The built-in layout and empty roster are `<script type="application/json">` blocks in the
markup. During the split they stay in `index.html` exactly as they are. Step 2b replaces the
layout block.

## 2. Split, change nothing, and build the test page

**No Node, no npm, no build step, no package.json.** The owner does not run a toolchain and
GitHub Pages serves these files unchanged. Anything requiring a build breaks both.

Order of work, one commit each:

1. Strict-mode probe (above). No commit unless it finds something.
2. Shell: `index.html` (markup only), `styles/app.css`, and the whole legacy script moved
   **as-is** into `src/main.js` as one module. Proves module loading and strict mode first.
3. `test.html`, built now while the split is trivial. It must pass 100% at this point; if it
   does not, the test is wrong.
4. Peel modules off one area at a time, leaves first: help, util, colors, layout, cards,
   alphalist, printmap, planner, versions, state, sidebar, seatmap, ui. After each: `test.html`
   all green, the app loads with no console errors, commit.
5. Hands-on check in a browser for what `test.html` cannot reach: painting by drag, undo/redo,
   versions, settings, theme.
6. Report and stop. No backlog work until Nick confirms the split is clean.

### `test.html`

A plain page. It loads `legacy/index.html` and the new `index.html` in two hidden same-origin
iframes, opens the same fixture in each with the app's own `openFile`, and compares outputs
**exactly**. In the new app it reaches the modules with a dynamic `import()` run inside the
iframe, so it tests the real instances the app is using, with no test hooks in app code.

For each fixture in `test/fixtures/` (v1 and v2):

- **Planner**, scenarios A, B, C: step text, warnings, resulting assignments, cards changed.
- **Known-good numbers** from `docs/for-claude/planner.md`: v1 against the documented real-run
  answers, v2 against its recorded baseline.
- **Pew cards**: `buildDocs()` output and the generated WordprocessingML.
- **Alpha list and printed map**: the full HTML each writes (capture `window.open`).
- **Rendered map and sidebar**: `innerHTML` after load.
- **Colors, roster CSV export, save payload** (ignoring `savedAt`).

Each check prints pass/fail. Autosave writes to `sessionStorage`, which is per tab, so running
the tests cannot overwrite seating open in another tab.

### As built (2026-12-01) — awaiting Nick's confirmation

Done as above, with these differences, all deliberate:

- **Order:** `state.js` went second, straight after `util.js`, because every later module writes
  shared state through its setters.
- **Ownership:** `compareDoc` lives in `versions.js` (only that code writes it, so no setter);
  `reqs` lives in `state.js` (written by the make-changes window and the batch-file button).
  Setters: `sel`, `mode`, `showLabels`, `SZ`, `curVenue`, `armed`, `fileHandle`, `dirHandle`,
  `dirName`, `activePlan`, `reqs`. 28 writes, in 24 places, became setter calls; nothing else was edited.
- **Load-time listeners** stay in legacy order: blocks owned by one module are wrapped in
  `initPainting()` (seatmap), `initWire()` (sidebar), `initModal()` (ui), called from `main.js`
  where legacy ran them. `main.js` holds only load-time statements and ends with `boot()`.
- **Mechanical, not by hand.** Modules were generated from the shell commit's `main.js` by a
  script that copies each top-level declaration verbatim, adds `export`, and generates imports.
  Side effect: 8 imports are unused (a module imports a name it only uses as a local or an object
  key, e.g. `dirty` in `planner.js`). Harmless; left for a separate tidy-up if wanted.
- **`help.js`:** `showHelp` reads the exported `HELP` string instead of a DOM element. The only
  code change in the split besides setters and `export`.
- **`test.html`** grew an interactions section (19 clicks in both apps, comparing page and shared
  state after each) so the setter paths are covered. 96 checks.
- **Caching:** `python3 -m http.server` let the browser reuse stale files during testing. Use
  `scripts/serve.py` (same, with `Cache-Control: no-store`). Every split commit was re-verified
  under it.

## 2b. Read the default layout from `data/ASM_seat_layout.json`

**Done 2026-12-01** (c0d46f3). As planned, plus: `freshState` deep-copies the imported layout,
because a JSON module is one shared object and the old per-call parse gave each document its own
copy. The start-up comparison in `test.html` runs only while legacy's frozen layout still equals
the data file; once Nick changes a default it is skipped, by design.

The one deliberate behavior change, after the split is confirmed. Nick wants a single file he
can update when the default rooms change (see `docs/for-nick/changing-default-seats.md`).

- Import it as a JSON module: `import layout from "../data/ASM_seat_layout.json" with { type:
  "json" }`. Keeps start-up synchronous; no `fetch`, no async boot.
- Delete the embedded `venue-default` block from `index.html`.
- Add a `test.html` check that a fresh document's layout equals the data file.
- Year documents keep their own copy of the layout. This changes only what a **new** document
  starts with; applying a new layout to an existing year is the existing layout-import path.
- Update `docs/for-nick/changing-default-seats.md`: remove the stub banner, fill in what was
  confirmed.

## 3. Deploy to GitHub Pages

**Done 2026-12-01.** Live at https://nzufelt.github.io/asm_seater/. Before the first push, the
real-name check found real names in one inherited help-text line; all commits were rewritten to
remove it (see `docs/for-nick/privacy.md`). `.nojekyll` makes Pages serve files unchanged. On the
live site: modules and the JSON layout load, `canWriteFiles` and `canPickFolder` are true, and
`test.html` passes 97 of 97. Owner guide: `docs/for-nick/publishing.md`.

Nick enables Pages in the repo settings; you prepare whatever config the build needs.
Pages serves https, which matters: the File System Access API (Save writing back to the same
file, and the working-folder picker) works there and does not in the artifact iframe.

**Offline caveat.** ES modules do not load from `file://`. Decided: do nothing for now — see
`docs/for-claude/open-questions.md` for the reasoning and the trigger to revisit.

## 4. Then features

`docs/for-claude/backlog.md`, in order. The printed map comes first (Nick, 2026-12-01).

## Working arrangement

- Your colleague gets the Pages URL plus the shared folder of data files.
- She sets the working folder once (Settings), after which the header shows `folder/file.json`
  and Save writes straight back.
- One document file per academic year; versions live inside it.
