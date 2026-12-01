# Changing the default seats

## The one thing to know

**There is one source of truth for the rooms: `data/ASM_seat_layout.json`.**

It holds every room, row, seat count, chair, aisle and card colour. No names, so it is safe in
the public repository. The app reads it whenever it starts a **new** document.

But each year's seating file **also carries its own copy of the layout**, so changing the default
does not change a year file that already exists. That gives two different requests your
colleague might make:

| She says | What it means | Where it changes |
|---|---|---|
| "From now on, Kemper row 7 should have 11 seats." | The default for future years. | The data file (and her current year file, if it applies now). |
| "Kemper row 7 has 11 seats *this term*." | Only the current year. | Her year file only. |

## When she has changed the rooms in the app

This is the usual route: she edits the rooms herself with **Edit seats**, in her year file.

1. In the app, she opens **Settings** and clicks **Save seat layout**. That downloads a file
   named like `ASM_2026–27_seat_layout.json`: just the rooms, no names.
2. She sends you that file.
3. Put it in the repo as `data/ASM_seat_layout.json`, replacing the old one. Or move it into the
   repo folder and ask Claude Code: *"Make this the new default layout."*
4. Check it (below), commit, and push. GitHub Pages republishes within a minute or two, and
   every new document starts with those rooms.

**One catch:** that file also carries her document's **title** (for example "ASM 2026–27"), and
the title in the data file is the default title of a new document. Look at the `"title"` line
before committing. This is tied up with a backlog item to give new documents a clearer default
title.

## When you are given the change in words

Ask Claude Code, in this repo: *"Change the default layout so Kemper row 7 has 11 seats."* Paste
her wording as she gave it. Claude edits the data file, checks it, shows you the diff and
commits it.

You can edit the file by hand. It is JSON, so a missing comma breaks it, and a broken file stops
the app loading at all (a blank page) until it is fixed. That is why the check below matters.

## Checking a new default before you push

```
python3 scripts/serve.py
```

Then open http://localhost:8000/test.html. Look for:

- **"a new document's rooms come from data/ASM_seat_layout.json"**: passes if the file loads.
- **"start-up page not compared: the default layout has changed since legacy"**: expected after
  any change. The frozen original app keeps the old rooms.

If the page shows "new app loaded" failing, the file is broken. Ask Claude to find the error.

## Applying a new layout to the year she is already in

The app can bring a layout into an open year file: open the year file, then **Open** again and
choose the layout file. The rooms are replaced and everyone keeps their seats. Any seat that no
longer exists (a row got shorter) is listed in a message, never silently dropped.

## Catching changes she made but never sent

She may change rooms in her year file and never click Save seat layout, so the default never
hears about it. The app does not flag this yet (it is on the backlog, item 10). Until then, as
part of your recurring check, ask her whether any room changes this term should become the
default.
