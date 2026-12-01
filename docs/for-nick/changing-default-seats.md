# Changing the default seats

> **Status: stub.** Steps marked *(after the change)* describe how this will work once the app
> reads its defaults from the data file. That change is planned straight after the module
> split (see `docs/for-claude/migration-plan.md`, step 2b). Until then, the app uses a copy
> built into `legacy/index.html`, and this guide is a preview.

## The one thing to know

**There is one source of truth for the rooms: `data/ASM_seat_layout.json`.**

It holds every room, row, seat count, chair, aisle and card colour. No names, so it is safe in
the public repository.

But each year's seating file **also carries its own copy of the layout**. So there are two
different requests your colleague might make, and they have different answers:

| She says | What it means | Where it changes |
|---|---|---|
| "From now on, Kemper row 7 should have 11 seats." | The default for future years. | The data file only. |
| "Kemper row 7 has 11 seats *this term*." | The current year's file. | Her year file (and the data file, if it's permanent). |

## Changing the default *(after the change)*

1. Ask Claude Code, in this repo, something like: *"Change the default layout so Kemper row 7
   has 11 seats."* Paste her wording as she gave it.
2. Claude edits `data/ASM_seat_layout.json`, shows you the diff, and commits it.
3. Push. GitHub Pages republishes within a minute or two.
4. Any **new** year file the app starts will use the new layout.

You can also edit the file by hand. It is JSON, so a missing comma breaks it, and a broken
file stops the app loading at all until it is fixed. Asking Claude is safer: it checks the file
with `test.html` before committing.

## Applying it to the year she's already working in

The app can import a layout into an open year file: open the year file, then use Open again and
choose a layout-only file. Rooms are replaced; everyone keeps their seats. Any seat that no
longer exists (a row got shorter) is listed in a message, never silently dropped.

> **To confirm and fill in:** how she gets the layout file (download link from the Pages site,
> or a copy in the shared folder), and whether a one-click "update rooms to the current
> default" button is worth adding to the backlog.

## Changing rooms only for this year

She can do this herself in the app with **Edit seats**, and it is saved in her year file. Ask
whether it should also become the default; if so, follow "Changing the default" above.
