# Backlog

Requirements settled in conversation. Ordered by what is needed first: Nick sets the order.

## 0. Urgent, from Nick's meeting with his colleague (2026-12-01)

Do before anything else below. Decisions settled with Nick the same day:

- **Poster: no labels beside rows.** Seats widen until every run of **2 or more** seats holds its
  full name and count inside its bar (the "longest short bar" sets the width); the map then
  scales to fit as before, and rows stretch vertically as before. One-seat runs would need seats
  ~3× wider (a third of the print size), so their text shrinks to fit instead.
- **Poster: the balcony gets its own page**, sized like Kemper: halfway between the main floor's
  scale and filling its own sheet, centred. Three pages: main floor, balcony, Kemper or JBH.
- **Alpha list: no PG column.** Four columns, 9th–12th; PG and 12th/PG count as 12th.
- **Alpha list: less white space.** Tighter lines so the text prints larger. Output **both**
  layouts for now: one column per grade, and two columns per grade.
- **Row audits on the working map (screen only).** Rows of the chapel main floor and Kemper's side
  blocks (Rows 1–6 and 15–20) get a warning when the row is **full and** either holds 3 or more
  advisories or has an advisory with a single seat in it. (Rule: at least two people per
  advisory per row, at most two advisories per row; see item 4, Hard planner constraints.)

### Poster: three versions for the colleague to choose from (Nick, 2026-12-01)

The poster output currently holds **three versions** (3 pages each, no caption on the page), so
one PDF goes to the colleague and she picks: 1 no joins, full name on every bar; 2 joined rows,
full name on every bar, bars without borders (colour only); 3 joined rows, full name on the
biggest bar and count elsewhere. Bridges in 2 and 3 are a notably lighter shade of their bar
(`BRIDGE_LIGHTEN`). All three share one layout. An earlier fourth version (initial + count on the
smaller bars) was dropped. **Once she chooses, drop the other two** (`VERSIONS` in
`src/printmap.js`, and `versionChecks` in `test.html`).

## 1. Printed map / poster: iterate with Nick (urgent, raised 2026-12-01)

**Done 2026-12-01, approved by Nick after five rounds of marked-up printouts.** What the poster
is now, in `src/printmap.js` (each point is checked by `posterChecks` in `test.html`):

- No title or subtitle. Key at the bottom left of the chapel page: grade labels only.
- Page 1: chapel main floor and balcony, with a gap between them. Page 2: Kemper or John Barry Hall.
- 24×36 landscape by default. Page 1 zooms to fit, then its rows grow taller (`--rh`) to fill the
  height. Page 2 keeps page 1's row height and sits halfway (`PLAN_ROOM = 0.5`) between page 1's
  zoom and filling its own sheet, centred both ways.
- Seats 20 wide by 14 tall (`SW`), so more names fit inside their run.
- Light shades only (`posterColors`), so all text is dark. The working map is unchanged (see
  `open-questions.md`).
- Every run shows its full name and count. If it does not fit inside its bar, it is plain dark
  text just outside its row (row number outermost), on the side where the run has no neighbour.
- Printing tip for Nick: Chrome's own headers and footers (title, path, date) are switched off in
  the print dialog under More settings.

Rounds 1–4 as agreed, kept for the record:

**How it is used:** posted outside the chapel so students can find their seats, and emailed to
advisors so they can plan with their advisories. The alpha list is used the same way. So it must
read from a distance on a wall and on screen or a home printer.

**Round 1, agreed with Nick from a marked-up printout of the synthetic v2 poster (2026-12-01):**

- Key: drop the colour names ("PA Blue", "Orange Accent", "Green Accent", "Abbot Blue"); keep the
  grade labels. Drop the "empty seat" and "loose chair" entries.
- Drop the footer sentence (it also repeated itself).
- **Use the side white space: both** scale the map up so the rooms span the page width, **and**
  put any name that still does not fit beside its row.
- **No truncated names, no bare counts.** Today a short run shows "Umb 2", and a one-seat run
  shows just "1". Every run gets its full short name and count; if it does not fit inside the run,
  it goes beside the row, on the side the run sits at or ends at. Rows hold at most two
  advisories (John Barry Hall excepted, which should rarely overflow once scaled up).
- **Printed at 24×36 (landscape).** Make Poster the default size; keep Letter and Tabloid.
- **Two pages:** page 1 is the chapel (main floor and balcony), page 2 is Kemper or John Barry
  Hall. Each page scales on its own to fill its sheet.
- **Outside labels on the left:** the row number stays outermost, then the label, then the seats.
- Code: `printMap` in `src/printmap.js` writes a whole page (its own CSS and a size selector) into
  a new window. Related bullets already on the backlog: show the initial when surnames clash on
  the printed map, and keep run capacities off it (item 6, Map view).
- Tests: `test.html` no longer compares the printed map with legacy's (recorded exception); it
  checks the agreed behaviour instead.
- Later rounds: a gap above the balcony; taller rows fill the chapel page; the plan room at the
  chapel's scale (too small), then halfway to filling its sheet and centred; no title; key at the
  bottom left; light shades with dark text; outside labels as plain text next to their row.

## 2. Rotation rewrite (correctness)

The one correctness bug, but not urgent: Nick and his colleague rotated the seats for winter
2027 by hand, so no rotation needs to run until the spring term. Do it before then.

See `docs/for-claude/planner.md`. When a rotation runs, freeze every seat not currently held by a
10th-grade advisory. Rejected writes, not weighted costs. If it cannot balance inside that
footprint, report and stop.

No layout tagging is needed. An earlier design using named regions was rejected — it required
hand-maintained data that would go stale.

## 3. Hard planner constraints

- No advisory left as a singleton in a row on its own.
- At most two distinct advisories per row, except John Barry Hall.
- If unsatisfiable, report failure. Manual fixing is acceptable to the user.

## 4. Versions

- Year moves to the file level; `term` becomes Fall / Winter / Spring plus `detail`.
- **Edit** a version's term and detail after the fact.
- **Delete** a version. Not the one currently active. Deleting a middle version just removes
  the checkpoint — snapshots are full, so A → C still reads cleanly.
- Saving a new version from an older point is allowed; it appends. No version tree needed.
- **Then: printed titles from the term.** The alpha list's heading is a placeholder, "ASM Seating by
  Grade and Advisor Last Name" (Nick, 2026-12-01). Once the year and term exist, use them in it,
  for example "ASM Seating, Winter 2027, by Grade and Advisor Last Name". Agree the wording.

## 5. Advisory list

- Filter **"all incomplete"** — anything over or under target, excluding reserved blocks
  (no target).
- Filter **"has not yet had a term in the chapel"** for 10th grade. Counts only versions saved
  in the file; the current unsaved state does not count.
- Filter by **capacity**, exact match, multi-select.
- **Total deficit** for the current filtered list, small and grey, at the foot of the list:
  "Total deficit: 19". Sum of (target − seated) over filtered advisories that are **under**
  target only. Over-seated advisories do not subtract, and advisories with no target are
  excluded. Worked example: a list showing 0/9, 5/7 and 0/8 reads "Total deficit: 19".
- The filter dropdowns' chevron sits too close to the right edge. The selects use a custom
  border and padding but keep the native arrow; `padding-right` does not leave room for it.

## 6. Map view

- ~~Show the initial when two advisories share a surname ("K. Alvarez", not "Alvarez").~~ Done
  (2026-12-01) on the working map, the poster and the alpha list: the name's own prefix is kept
  ("Fd." when two share a first letter), falling back to the initial field. `labelName` and
  `sharesSurname` in `src/util.js`; `initialChecks` in `test.html`.
- Show capacity per run in the working map only: "Okonkwo: 2/7" and "Okonkwo: 5/7".
  Not on the printed map.
- **Pillars**: fixed in the same place every term. Model as a blocked seat type in the layout,
  not a pseudo-advisory, so they never reach cards or counts. Most short rows are pillars.

## 7. Manual tools

- **Shift a collection of advisories upward** — e.g. all seniors move up a row to close a gap.
  Manual, used rarely, not a prominent button.

## 8. Small

- When a version is saved, the status line reads "107 moves applied and saved as the version
  …". Confirm that count is moves, not seats, and that it matches the plan's step list.

- Typo: "Rotate the lowers: bring 14 advisorys into the chapel" → pluralize correctly.

## 9. Wording and downloads (raised by Nick, 2026-12-01)

These change output on purpose, so `test.html` must stop expecting legacy's output for the
affected piece. Record each exception in the test page, with the reason.

- **Default title for a new document.** With no file open, the header and the browser tab show
  "ASM 2026–27", which reads like a file name and goes stale next year. Nick's suggestion: "Blank
  year, save first". The default comes from `title` in the layout (`data/ASM_seat_layout.json`
  after migration step 2b). Note: the title also becomes the **suggested file name** on Save
  (`suggestedName()`), so that default needs its own sensible value, not
  `Blank_year,_save_first.json`. Settle both wordings with Nick.
- **Pew card wording.** Two printed lines read as instructions from the tool, not as a card:
  "THIS CARD HANGS HERE — FOLLOW THE ARROWS" and "ORDER FROM THIS AISLE ↓" (in `cardXml`,
  `src/cards.js`). Agree replacement wording with Nick, or whether they go entirely.
- **Pew cards as one ZIP.** `exportCards` downloads one `.docx` per card colour, 350 ms apart,
  which scatters files in a messy Downloads folder. Download a single ZIP holding them all.
  `src/cards.js` already has a ZIP writer (`zip`, used to build each .docx). Keep the "changed
  cards only" option, naming the ZIP to match.

## 10. Default layout: notice when a year file's rooms differ (raised by Nick, 2026-12-01)

Depends on migration step 2b (the default layout comes from `data/ASM_seat_layout.json`).

- **Settle the process with the colleague first.** She may simply edit rooms in her year file
  (Edit seats) and never click "Save seat layout", so a lasting change would never reach the
  default. Nick will check this as part of his recurring task for this work.
- **Then build a notice in the app:** when the open document's rooms differ from the default
  layout, say so, along the lines of "The seating layout in this file is different from the
  default. If this should become the new default, update the default seat layout file." Compare
  venues, areas (rows, seats, chairs, card anchors, printed seats) and aisle colours, not the
  title. Wording and placement (header pill? Settings?) to agree with Nick; it should not nag on
  every load for a deliberate one-term change.
- Consider a direct "Save seat layout" link in the notice, so the hand-off is one click.

## 11. Follow-ups from the split and the poster (raised 2026-12-01)

- **Check the poster with real data.** It was designed on synthetic data, whose invented names
  run longer than real surnames. Nick: open the real year file in the live app, Print Map at
  24×36, and look before the winter poster goes up. Claude cannot do this (no real data).
- **Review the alpha list the same way.** It is used like the poster (posted outside the chapel,
  emailed to advisors), so it may deserve the same marked-up-printout rounds.
- **Tidy 8 unused imports** left by the mechanical module split (e.g. `dirty` in `planner.js`,
  which only uses a local of that name). Harmless; no behaviour change.
- **Optional:** a line in the poster window telling the printer to untick Chrome's "Headers and
  footers" (they print the title, file path and date in the corners).

## Already built this session, verify it survives the split

- Term and year pickers in the version windows.
- Grade checkboxes in Edit advisory (9th / 10th / 11th / 12th / PG, plus an "other" field).
  Ticking 12th and PG together stores `12th/PG`.
