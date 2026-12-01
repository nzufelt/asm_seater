# Migration plan

**Audience: Claude Code.** This is the work to do in the repo, not instructions for Nick.
Steps 1–3 change no behavior; resist the urge to fix anything while moving.

Delete this file once the split and deploy are done and confirmed.

## 1. Repo

```
asm-seating/
  index.html            # shell: markup, <link>, <script type="module">
  src/
    state.js            # S, undo/redo, autosave, file open/save
    layout.js           # areas, rows, regions, column widths
    seatmap.js          # the working map, painting, selection
    sidebar.js          # advisory list, filters, selection card
    planner.js          # requests, boundary graph, chains, cycles, rotation
    versions.js         # change sets, compare
    cards.js            # ZIP + WordprocessingML pew cards
    alphalist.js        # printable index
    printmap.js         # poster map
    colors.js           # grade palette, shade assignment
    ui.js               # modals, settings, help
  styles/app.css
  data/                 # layout + scenarios (no student names)
  docs/                 # these files
  legacy/index.html     # frozen reference
```

The help text is long prose and currently lives inline. Move it to `src/help.js` as a single
exported string so it can be edited without touching logic.

## 2. Split, change nothing, and build the test page

Add `test.html` at the repo root: a plain page that imports the modules, runs the planner
against synthetic fixtures, and prints pass/fail to the screen. **No Node, no npm, no build
step, no package.json.** The owner does not run a toolchain and GitHub Pages serves these
files unchanged. Anything requiring a build breaks both.

Move code as-is. After each module, load the page and confirm it still works. The frozen
`legacy/index.html` is the oracle: same data in, same cards and alpha list out.

Verify against the numbers in `docs/for-claude/planner.md` before continuing.

## 3. Deploy to GitHub Pages

Nick enables Pages in the repo settings; you prepare whatever config the build needs.
Pages serves https, which matters: the File System Access API (Save writing back to the same
file, and the working-folder picker) works there and does not in the artifact iframe.

**Offline caveat.** ES modules do not load from `file://`. Decided: do nothing for now — see
`docs/for-claude/open-questions.md` for the reasoning and the trigger to revisit.

## 4. Then features

`docs/for-claude/backlog.md`, in order. The rotation rewrite first.

## Working arrangement

- Your colleague gets the Pages URL plus the shared folder of data files.
- She sets the working folder once (Settings), after which the header shows `folder/file.json`
  and Save writes straight back.
- One document file per academic year; versions live inside it.
