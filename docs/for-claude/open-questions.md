# Open questions and deferred concerns

Things consciously not decided. Revisit when the trigger appears, not before.

## Offline / single-file bundle — deferred, probably never needed

**The concern.** The app is being split into ES modules. ES modules do not load from a
`file://` URL — the browser blocks them for cross-origin reasons — so a multi-file build
cannot be opened by double-clicking `index.html`. It only works served over http(s).

**Current decision: do nothing.** The colleague works from a GitHub Pages URL plus a shared
folder of data files. Nobody needs an offline copy.

**The trigger to revisit.** Any of:

- Someone needs to use the tool with no network, or where the Pages URL is blocked.
- The repo needs to be handed to someone who cannot or will not run a local server.
- A copy must be archived such that it still runs in ten years without GitHub.

**The fix if it happens.** Add a build step that inlines every module and the CSS into one
HTML file, emitted alongside the normal build. Roughly an hour of work with esbuild or a short
Node script. It is much easier to add at that point than it is to keep a parallel single-file
version maintained in the meantime — so do not pre-build it.

**Worth noting.** `legacy/index.html` in this bundle is a genuine single-file copy of the
working app. It is frozen at handoff and will drift, but it is a real fallback for the archive
case, and it is the oracle for verifying the split.

## Rotation leftovers

Whether to unlock empty seats adjacent to the lower footprint during a rotation. See
`docs/for-claude/planner.md`. Decide after seeing how often the strict version leaves a mess.

## Light-only colours on the working map

The printed poster uses only shades light enough for dark text (`posterColors` in
`src/colors.js`); the working map on screen keeps the full range, with white text on dark shades.
Nick confirmed (2026-12-01) keeping the screen as it is for now.

**The trigger to revisit.** Nick asks for the screen to match the poster, or white-on-dark text is
reported hard to read on screen. The change is one line (`assignColors` would use
`lightShadesFor`), but `test.html` compares the working map's colours with legacy, so it would need
a recorded exception.

## Poster: joined groups outlined as one L-shape

Nick wants a poster version where each joined group (an advisory's bars in neighbouring rows plus
the bridges between them) has **one outline around the whole shape**, so most groups read as
L-shapes, instead of each bar's border cutting across the bridge.

**Tried once (2026-12-01), reverted.** Commit `e397a2d` added it as "version 5": bars lost their own
border; each bar drew only its outside edges as separate thin elements (sides, plus top and bottom
except where a bridge attached) and each bridge drew its two sides. It looked right in the browser,
but Nick's output **would not open ("the format seems corrupted")**, so it was reverted
(`0c33065`). The cause was not found. Suspect: ~3,000 extra absolutely positioned elements per
poster, which may break printing or saving as PDF. Not confirmed.

**Before trying again:** reproduce the failure first (open the file, print to PDF at 24×36, try
another browser), then fix the cause. A lighter approach worth trying: draw each group's outline
as one SVG path, or as an `outline` on a wrapper, rather than many edge pieces.

**The trigger to revisit.** Nick asks for it again, or once the colleague has chosen among the
four current versions.

## PG as a separate grade

`12th/PG` is currently one value, giving seniors one alpha-list column. If the school ever
wants PG students listed separately, set those advisories' grade to `PG` and a column appears
on its own. No code change needed — but every senior advisory's grade would need editing.

## CMYK output

Dropped. Browsers emit RGB PDFs and cannot specify CMYK or Pantone. If true press separations
are ever needed, that is a designer rebuilding the map from the PDF, not a feature here.
