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
