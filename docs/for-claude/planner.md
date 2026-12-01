# The batch planner

## What it is for

Between terms a handful of changes arrive by email: an advisor goes on sabbatical, a student
switches advisory, a roster count was wrong. The planner takes the whole batch at once and
works out the seating, because a batch is cheaper than the same changes one at a time —
separate moves can share rows, and a row already being reprinted costs nothing more.

## The cost metric

**Number of pew cards whose printed wording changes.** Not seats moved, not rows touched.
A reprinted card is a person who has to notice, which is the real cost. A row in a block with
two aisles prints two cards; a row in an outer block prints one; a seat-card row prints one.
Getting this wrong (counting rows instead of cards) made the planner undervalue the outer
blocks — fixed, but worth knowing.

## Request types

| kind | fields | effect |
|---|---|---|
| `rename` | `id`, `to` | changes `display` only; no seat moves |
| `move` | `from`, `to`, `n` | transfer between advisories |
| `size` | `id`, `delta`, `reason` | one advisory's count changes with no counterpart |
| `rotate` | `outIds[]`, `inIds[]` | the lower rotation |

## How it settles

All moves reduce to boundary operations on an assignments map:

1. **Boundary shift.** Where two advisories sit side by side in a row, one seat crosses the
   line. Touches one row. Also works vertically — an advisory's blob can grow around the
   corner into the row above or below where columns overlap. Without the vertical edges the
   graph is disconnected, because many advisories own whole rows.
2. **Block swap / cycle.** Where sizes already line up, two or more advisories trade places
   outright. Cycles up to length 4.
3. **Empty space.** Unassigned seats are a virtual source node, so a short advisory can pull
   from spare space through a chain. A surplus advisory can hand a seat back and leave it empty.

Each iteration costs every available option in cards and takes the cheapest. Chains that stay
inside one grade are cheaper than chains that cross grades.

## The rotation, and why it is broken

**Intent.** Kemper means watching a screen, so the 10th grade rotates through the chapel a
third at a time across three terms. Roughly 1/3 of lowers in the chapel, 2/3 in Kemper.

**Current behavior: badly wrong.** Three distinct symptoms, all from the same cause — test a
rewrite against all three:

1. **Grade bleed.** 10th-grade advisories took chapel rows belonging to seniors and uppers.
2. **Shredding.** Many 10th advisories were left holding a fraction of their roster in
   scattered single seats surrounded by blanks — 1 of 7, 2 of 9, 2 of 8, across a dozen
   advisories at once. This is what constraint 2 in the backlog exists to prevent.
3. **Pointless churn.** An advisory already in Kemper, which should not have moved at all, was
   pushed further back into the room.

In aggregate: In the bugged file, 10th-grade advisories hold **553 seats
against a target of 340**. They have spread through the chapel into rows belonging to seniors
and uppers.

**Cause.** Rotation and settling are the same loop. After swapping chapel and Kemper blocks,
leftover imbalances are handed to the general planner, which is free to swap whole blocks with
any advisory anywhere if that looks cheap. The grade penalty is a soft cost and across 107
moves it got outvoted. One advisory that was already in Kemper being pushed further back is the same bug.

**Required fix — freeze everything that is not a lower.** When a rotation runs, compute the
mutable set once: the seats currently held by 10th-grade advisories. Every other seat is
locked. Any operation that would write a locked seat is rejected outright, not penalized.

This is a constraint on the primitive write, not a term in the cost function. That is the
point: the previous attempt made grade-crossing *expensive* and across 107 moves the optimizer
decided it was worth it anyway. A rejected write cannot be outvoted.

Consequences, all acceptable:

- The rotation is a permutation inside the existing lower footprint. The total number of lower
  seats cannot change, so if the incoming cohort's roster total differs from the outgoing
  total, seats are left empty or an advisory ends short. **Report that; do not reach outside.**
- It is more rigid than the general planner. That is deliberate. The user would rather fix a
  leftover by hand than find seniors scattered through Kemper.

**Open option, not yet decided.** Empty seats immediately adjacent to the mutable set, in the
same row, could also be unlocked, so a small imbalance is absorbed without touching another
grade. This softens the rigidity without reintroducing the bug. Try the strict version first
and see whether the leftovers are annoying enough to justify it.

**Rejected approach, for the record.** Tagging rows with named regions (`lowers-chapel`,
`ninth-chapel`). It needed hand-maintained data that would go stale whenever the room or the
grade distribution shifted, and it encoded a layout assumption that is not actually stable —
9th grade fills the balcony then takes the very back of the main floor, with the 10th-grade
third in front of them, and that arrangement is not guaranteed year to year.

## Hard constraints to add

Both are hard rules; if a batch cannot satisfy them, report failure rather than break them:

- No advisory may be left as a **singleton in a row on its own**.
- **At most two distinct advisories per row** — except John Barry Hall, where the geometry
  makes it impossible.

## The bugged file

`ASM_2026-27_BUGGED_rotation.json` in the private data folder is a real failed run, kept as a
regression case. It is **not in the repo** — it is full of real names. Load it by hand when
working on the rotation and confirm a rewrite does not reproduce any of the three symptoms.

## Known-good results to regression-test against

Measured with the legacy app on the real Fall 2026 file, before John Barry Hall was seated:

- one student between two adjacent advisories → 1 card
- a batch of three changes (two moves plus a rename) → 2 cards total
- Scenario A (13 changes) → 14 moves, 10 cards, no warnings
- Scenario C (19 changes) → 21 moves, 43 cards, no warnings

If a rewrite changes these materially, something regressed.

### Synthetic fixtures

Tests run on synthetic copies in `test/fixtures/`, made with `tools/anonymize.html`: invented
names, real seats, counts, grades and alphabetical order. Two exist, from two states of the
same term. Numbers below are from the legacy app's `planBatch` and `cardsChangedBy`.

| Scenario | `fall-2026-v1.js` | `fall-2026-v2.js` |
|---|---|---|
| A (13 changes) | 14 moves, 10 cards | 15 moves, 10 cards, 1 warning |
| B (11 changes) | 13 moves, 11 cards | 15 moves, 13 cards |
| C (19 changes) | 21 moves, 43 cards | 21 moves, 43 cards, 1 warning |

- **v1** is from the stale file the numbers above were measured on (John Barry Hall empty, two
  saved versions). It reproduces A and C exactly, which is what shows the anonymizer preserves
  planner behaviour. Keep it: it is the only fixture tied to an independently recorded answer.
- **v2** is from the up-to-date file (John Barry Hall seated, five saved versions). Its numbers
  are a baseline recorded from the legacy app, not independently checked. The A and C warnings
  are each one advisory boxed in and short by one seat: the scenarios were written against the
  emptier v1 seating. Reporting that is correct behaviour, not a regression.
- The one-student and three-change cases above name no advisories, so they cannot be replayed
  on either fixture yet.
