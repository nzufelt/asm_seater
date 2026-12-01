# Backlog

Requirements settled in conversation. Ordered: correctness first, then the rest.

## 1. Rotation rewrite (correctness — do first)

See `docs/for-claude/planner.md`. When a rotation runs, freeze every seat not currently held by a
10th-grade advisory. Rejected writes, not weighted costs. If it cannot balance inside that
footprint, report and stop.

No layout tagging is needed. An earlier design using named regions was rejected — it required
hand-maintained data that would go stale.

## 2. Hard planner constraints

- No advisory left as a singleton in a row on its own.
- At most two distinct advisories per row, except John Barry Hall.
- If unsatisfiable, report failure. Manual fixing is acceptable to the user.

## 3. Versions

- Year moves to the file level; `term` becomes Fall / Winter / Spring plus `detail`.
- **Edit** a version's term and detail after the fact.
- **Delete** a version. Not the one currently active. Deleting a middle version just removes
  the checkpoint — snapshots are full, so A → C still reads cleanly.
- Saving a new version from an older point is allowed; it appends. No version tree needed.

## 4. Advisory list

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

## 5. Map view

- Show the initial when two advisories share a surname ("K. Alvarez", not "Alvarez").
  Applies to the working map **and** the printed map.
- Show capacity per run in the working map only: "Okonkwo: 2/7" and "Okonkwo: 5/7".
  Not on the printed map.
- **Pillars**: fixed in the same place every term. Model as a blocked seat type in the layout,
  not a pseudo-advisory, so they never reach cards or counts. Most short rows are pillars.

## 6. Manual tools

- **Shift a collection of advisories upward** — e.g. all seniors move up a row to close a gap.
  Manual, used rarely, not a prominent button.

## 7. Small

- When a version is saved, the status line reads "107 moves applied and saved as the version
  …". Confirm that count is moves, not seats, and that it matches the plan's step list.

- Typo: "Rotate the lowers: bring 14 advisorys into the chapel" → pluralize correctly.

## Already built this session, verify it survives the split

- Term and year pickers in the version windows.
- Grade checkboxes in Edit advisory (9th / 10th / 11th / 12th / PG, plus an "other" field).
  Ticking 12th and PG together stores `12th/PG`.
