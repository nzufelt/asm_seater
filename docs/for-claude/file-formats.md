# File formats

Three kinds of file. All JSON except the roster, which is CSV.

## 1. The document (`kind: "seating"`) — one per academic year

```json
{
  "version": 4, "kind": "seating", "title": "ASM 2026–27",
  "venues": [ { "id": "kemper", "name": "Kemper Auditorium", "plan": "A" } ],
  "areas": { "MF-A": { "name": "Rows 2–31", "group": "chapel-main", "col": 0,
                       "band": "blocks", "align": "right",
                       "rows": [ { "label": "2", "seats": 6 } ],
                       "ends": [ { "side": "right", "doc": "Left Aisle", "order": 2 } ] } },
  "docColors": { "Left Aisle": "C0392B" },
  "docColorNames": { "Left Aisle": "red" },
  "advisories": [ { "id": "r-alvarez", "display": "R. Alvarez", "initial": "R",
                    "type": "advisory", "count": 7, "grade": "10th" } ],
  "assignments": { "MF-A|3|2": "r-alvarez" },
  "changeSets": [ ... ],
  "currentSet": "cs-winter-2027"
}
```

**Planned change (settled, not yet built):** the academic year moves to the file level
(`academicYear: "2026–2027"`) and `changeSet.term` becomes just `Fall` / `Winter` / `Spring`
plus the free-text `detail`. All three terms of a year share the file's year label.

## 2. The seat layout (`kind: "venue"`) — the rooms, no names

Same `venues` / `areas` / `docColors` keys, no `advisories` or `assignments`. Safe to host
publicly. This is what the app ships with as its built-in default.

## 3. The roster CSV

```
Advisor,Initial,Grade,Count
Alvarez,R,9th,8
Chen-Whitfield,T,11th; 12th,7
```

- Written with a **UTF-8 BOM**, or Excel mangles accented names. The importer strips a BOM.
- `Count` includes the advisor.
- `Grade` is semicolon-separated. `12th/PG` stays one value.
- Import matches on name and never erases seats already assigned.

## 4. A batch file (optional, "advanced")

A plain array of request objects, loadable in the Make changes window:

```json
[ { "kind": "rename", "id": "delacroix", "to": "Okonkwo" },
  { "kind": "move", "from": "alvarez", "to": "chen-whitfield", "n": 1 },
  { "kind": "size", "id": "delacroix", "delta": -1, "reason": "roster correction" } ]
```

## Loading rules

- A file with both `advisories` and `assignments` is a **document**: it replaces state and
  becomes the current file.
- A file with only `areas` is an **import** of the layout into the current document.
- Assignments pointing at rows or seats that no longer exist are dropped, counted, and
  reported — never silently discarded.
