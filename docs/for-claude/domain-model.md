# Domain model

## The rooms

Three venues, four from the tool's point of view:

| venue id | name | plan |
|---|---|---|
| `chapel-main` | Cochran Chapel — Main Floor | `shared` |
| `chapel-balcony` | Cochran Chapel — Balcony | `shared` |
| `kemper` | Kemper Auditorium | `A` |
| `jbh` | John Barry Hall | `B` |

**Plans.** Kemper is occasionally unavailable, and those students move to John Barry Hall.
The chapel is unaffected either way. So the document holds two seatings over one population:
plan A (chapel + Kemper) and plan B (chapel + John Barry). `activePlan` decides which venues
are visible, counted, and exported. A student is never counted twice across plans. A Kemper
plan is incomplete until John Barry is also seated.

## Areas and rows

A venue contains **areas** (seating blocks). An area has:

- `name`, `group` (the venue id), `col` (column index within its band), `band`
  (`wings` | `blocks` | `back` | `backrow` | `benches`), `align` (`left` default, `right`, `center`)
- `rows[]` — each with `label`, `seats` (count), optional `chairs[]` (seat indices that are
  loose chairs rather than fixed seats), optional `printedSeats` (what the original paper
  chart claimed), optional `seatCard` + `anchor`, optional `gapAfter`
- `ends[]` — which aisle each end of the area faces, and which card document it belongs to

**Bands and columns.** Bands that occupy the same set of column indices share one set of
column widths so their aisles line up down the page. Bands with different shapes are sized
independently. This matters: getting it wrong made Kemper's front sections absurdly wide.

**Seat cards vs pew ends.** Most rows have a wooden pew end to clip a card to, and print one
card per aisle. Benches and wings have no pew end; those rows are flagged `seatCard` with an
`anchor` seat, print a single card, and show arrows pointing toward each advisory.

## Advisories

```
{ id, display, initial, type: "advisory" | "reserved", count, grade }
```

- `id` is stable and is what seats point at. **Renaming changes `display` only** — this is how
  a sabbatical handover works, and why no seat moves when an advisor changes.
- `count` is the target headcount, **including the advisor**.
- `grade` is a semicolon-separated list. `"12th/PG"` is deliberately one value, not two, so
  senior advisories get one alpha-list column rather than two near-identical ones.
- `type: "reserved"` marks a block of seats held for someone who is not an advisory
  (visiting guests, adult sections). Reserved blocks have no target count and are excluded
  from the alpha list.

## Assignments

A flat map, one entry per occupied seat:

```
"AREA_ID|ROW_LABEL|SEAT_INDEX": "advisory_id"
```

Seat index is 0-based, left to right as the room is drawn (stage at top). Everything else —
run detection, card ordering, the alpha list, the planner — is derived from this map. There is
no separate "block" or "run" object; a run is just consecutive seats with the same advisory.

## Versions (change sets)

```
{ id, term, detail, at, requests[], steps[], chapelLowers[], snap: { advisories, assignments, areas } }
```

Snapshots are **full copies, never diffs**. That is deliberate: it makes reverting, deleting a
middle version, and starting a new line of work from an old point all trivial.

`chapelLowers` records which 10th-grade advisories sat in the chapel that term, which is how
the rotation knows whose turn it is.
