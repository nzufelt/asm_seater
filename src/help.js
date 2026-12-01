// The help text: every word in the Help window and the (?) popups. Plain HTML, edit freely.
// Each section is a <div data-help="name">; showHelp(name) shows the one asked for.
export const HELP = `
<div data-help="main">
<h2>ASM Seating Builder</h2>
<p>This tool builds the all-school-meeting seating chart and prints the cards that go on the
pew ends. Nothing you do here leaves your computer: there is no server, no login, and no
account. Your work is held in this browser tab and in the files you save yourself.</p>

<h3>The short version</h3>
<p>Load the advisory spreadsheet from Settings. Click an advisory in the left panel. Drag across seats in the
room to seat them. Repeat until the left panel shows no one short. Save your work. Print the
cards.</p>

<h3>1. Load the advisory list</h3>
<p>Open <b>Settings</b> (the gear in the top bar) and click <b>Load roster (CSV)</b>, then pick the spreadsheet of advisories. Every advisory in it
appears in the left panel with the number of people it needs. If you want to see the expected
format first, click <b>Download blank template</b>, in the same place, for a sample file you can open in Excel.</p>
<p>Loading a roster never erases seats you have already placed.</p>

<h3>2. Seat people</h3>
<p>Click an advisory on the left to select it, then drag across seats in the room. Right-click
and drag to clear seats. Clicking a seat that already belongs to somebody selects <i>them</i> instead, which is
usually the quickest way to pick an advisory — so to hand one of Alvarez’s seats to Okonkwo, click any of
Okonkwo’s seats to select Okonkwo, then drag across the seat you want. A single click never overwrites anyone.</p>
<p>The selected advisory appears as a card at the bottom of the window, in its own color, with a bar showing
how many of its seats are filled, and a faint line pointing to where it sits. Selecting an advisory in another
room jumps you there; you can turn that off in Settings.</p> The count beside each advisory turns green when it has exactly the
seats it needs and red when it has too many.</p>
<p>Use the <b>Not yet full</b> filter to show only the advisories still waiting for seats. Buttons to clear or delete an advisory appear once one is selected.</p>
<p>The tool will not seat anyone for you. Who sits where is a judgement call, and the people
who make this chart know things the computer doesn't.</p>

<h3>3. Change an advisory</h3>
<p>Select an advisory and click <b>Edit</b>. You can rename it, which keeps every seat where it is — the usual
case when the advisory carries over but the advisor changes. You can change its grade, raise or lower the number
of seats it needs, and hand all of its seats to a different advisory in one step.</p>
<p>To move only some seats, select the receiving advisory in the left panel and drag over the seats you want.
Seats always belong to whoever was painted on them last.</p>

<h3>4. Making a batch of changes between terms</h3>
<p><b>Make changes</b> is the way to move from one term to the next. Build the whole batch first, then let
the app work out the seating in one go. A batch is cheaper than the same changes made one at a time, because
separate moves can share rows and so share reprints.</p>
<p><b>Load a batch…</b> reads a list of changes from a JSON file, for when the term’s changes arrive
by email and you’d rather keep them as a file than retype them.</p>
<p>Three kinds of change can go in a batch. <b>Advisor change</b> renames an advisory — nobody moves, every
seat stays put, which covers a sabbatical handover. <b>Move students</b> shifts a number of students from one
advisory to another. <b>Adjust an advisory’s size</b> changes one advisory’s number on its own, for when
there is no matching change elsewhere — usually a correction to a roster that was out of date, sometimes a
student leaving or arriving. It asks for a reason, which is kept in the version log. <b>Rotate the lowers</b> swaps the 10th-grade third sitting in the chapel for a third
sitting in Kemper.</p>
<p>When you click <b>Work out the seating</b>, the app reports how many pew cards would change — that is
what it is minimizing, because a reprinted card is a person who has to notice. It then lists every move, with
a <b>Why?</b> button on each if you want its reasoning.</p>
<p>It works two ways. Where advisories sit side by side it moves the boundary one seat, which touches a single
row. Where their sizes already line up it swaps whole blocks instead. It picks whichever costs fewer reprints,
prefers routes that stay inside one grade, and will use an empty seat rather than disturb anybody.</p>
<p>Applying the batch saves it as a version, so name it then: a term, and an optional detail like
"December only, keeps fall".</p>

<h3>5. Rotating the lowers</h3>
<p>Kemper means watching on a screen, so the 10th grade rotates through the chapel a third at a time across
the three terms. The app remembers which advisories have had their turn and proposes the third that hasn't,
sized to fit the seats the outgoing third leaves behind.</p>
<p>It matches outgoing and incoming advisories by size so most swap cleanly, then settles the handful of
students left over. Rotation reprints are not counted against the batch, since that churn is unavoidable.</p>

<h3>6. Two seating plans: Kemper and John Barry</h3>
<p>When Kemper is taken for something else, those advisories go to John Barry Hall instead. The chapel is
unaffected either way.</p>
<p>The <b>Seating plan</b> switch beside the room tabs moves between the two. Everything follows it: the
counts in the left panel, the alpha list, the cards, and the map. A student is never counted twice across
the two plans.</p>
<p>A Kemper plan isn't finished until John Barry is seated too, so build both while the term's numbers are
fresh rather than on the morning you need it.</p>

<h3>7. Fix the room if it's wrong</h3>
<p>In <b>Settings</b>, under Room setup, choose <b>Edit seats</b>. Each row gains three buttons: remove a seat, add a pew
seat, add a chair. In this mode, clicking a seat switches it between pew and chair. Chairs
draw as circles so you can see them at a glance.</p>
<p>Mark a seat as a chair only when it really is a loose chair rather than part of the pew.
It is rare. Its only effect is that the printed card will say so, which is what the people
in that row need to know.</p>

<h3>8. Say where each card hangs</h3>
<p>Still in <b>Edit seats</b>, the last button on each row says <b>Pew end</b> or <b>Seat card</b>. Most rows have a wooden pew end to clip a card to, so <b>Pew end</b> is right and there is nothing to do.</p>
<p>Some rows, mostly the benches and the wings, have no pew end. Click <b>Pew end</b> on those rows to switch them to <b>Card</b>, then click the seat the card will actually be rubber-banded to. A <b>Choose seat</b> button appears afterwards if you need to move it. That row then prints a single
card showing arrows pointing toward each advisory, rather than a card for each aisle.</p>

<h3>9. Undo, redo, and history</h3>
<p>Every change is a step you can take back. <b>⌘Z</b> (or Ctrl+Z) undoes, <b>Shift+⌘Z</b> redoes,
and the two arrow buttons do the same. A whole drag across seats counts as one step, not thirty.</p>
<p><b>History</b> lists every step in plain words — "Seated 6 seats for O'Brien", "Renamed Fan to Christian",
"Row 56: added a chair" — oldest first, with the current position highlighted. Click any step to jump
straight back to how things looked at that moment. If you then make a new edit, the steps after that
point are dropped, exactly as in Word.</p>
<p>History belongs to this browser tab and starts fresh whenever you reload or open a file. It is a
working undo, not a record of the term — saved files are the record.</p>

<h3>10. Versions</h3>
<p>A version is a point in this file you can return to, with a term and a detail line. <b>Make changes</b>
saves one automatically when you apply a batch; <b>Versions</b> lets you save one by hand at any time.</p>
<p>Going back to an earlier version never throws away the later ones — you can jump forward again. The
aim over a year is three versions, one per term, with the occasional in-between one when something shifts
mid-term.</p>
<p>Versions live in the file. One file per year.</p>

<h3>11. Naming and saving</h3>
<p>The big name at the top is the chart's title. Click it to change it. It shows on the browser tab too,
so two charts open side by side are easy to tell apart. It does not print on the cards or the alpha list.</p>
<p>Beside it is the file name, with a red dot and "unsaved changes" whenever there is work you haven't
written to disk yet.</p>
<p><b>Save As…</b> names a new file. <b>Save</b> (or ⌘S) writes to the file you named. In Chrome and
Edge, Save writes straight back to the same file on your computer. Other browsers don't allow that, so
every save downloads a fresh copy instead — the tool says which way it is working when it starts up.</p>
<p><b>Open…</b> loads a saved chart back in. Opening replaces what's on screen, so save first.</p>
<p>Work is also held in this browser tab as you go, so a reloaded tab recovers. Two tabs keep separate
drafts, which is what makes it safe to have Fall open in one and Winter in another. That draft is not a
backup — the saved file is.</p>
<p><b>Save seat layout</b>, in Settings, downloads something different: the shape of the rooms, with no
names in it. You only need that if you have changed seat counts, chairs, or card placement and want those
changes kept for next year.</p>

<h3>12. Comparing one version with another</h3>
<p>Click <b>Compare…</b> and choose a version saved in this file. A chip appears at the top showing what
you are comparing against; the ✕ on it turns comparison off.</p>
<p>With a comparison on, <b>Print Alpha List</b> marks every line: ▸ changed, + added, − removed.
Old names and old rows appear struck through next to the new ones, and unchanged lines go grey. It opens
showing changes only, which makes it a checklist for correcting an existing poster by hand; a button
switches to the full list.</p>
<p>An advisory that keeps its place but changes advisor shows as one renamed line rather than a removal
and an addition, because advisories are matched by identity rather than by name.</p>
<p><b>Download Pew Cards</b> then asks whether you want all of them or only the ones that differ. Printing
ten cards instead of two hundred is usually the point.</p>

<h3>13. Printing</h3>
<p><b>Export current roster (CSV)</b>, in Settings, writes the advisory list back out in the same format the importer reads — a good starting point for the next term.</p>
<p><b>Print Alpha List</b> opens the printable index of advisories and their rows in a separate window. Use your browser's
print dialog and choose Save as PDF.</p>
<p><b>Download Pew Cards (Word)</b> gives you one Word file per aisle, one card per page, landscape.
Each aisle has its own color so the people hanging them can keep the stacks straight.</p>
<p><b>Print Map</b> opens the whole room as a poster: chapel pews drawn as solid benches split into advisory
segments, loose chairs drawn as individual chairs, unassigned seats hatched. Pick Letter, Tabloid or a
24×36 poster from the dropdown, then print or save as PDF.</p>
<p>Advisory colors follow the Andover palette by grade — PA Blue for 12th and PG, Abbot Blue for 11th,
green for 10th, orange for 9th, yellow for an advisory spanning grades. Within a grade each advisory gets its
own shade, chosen so that no two touching advisories ever share one, and kept inside a lightness band so the
names stay readable on every color.</p>
</div>

<div data-help="roster">
<h2>The advisory spreadsheet</h2>
<p>Hand this page to whoever produces the advisory list.</p>
<p>Save the file as <b>CSV UTF-8</b> (in Excel: File, Save As, and pick "CSV UTF-8" rather than plain "CSV" — plain CSV mangles accented letters and apostrophes in names). One advisory per
row, with a header row at the top. In the tool, Settings has a <b>Download blank template</b> button that gives you a starting file.</p>
<table>
<tr><th>Column</th><th>What goes in it</th></tr>
<tr><td>Advisor</td><td>Last name only, spelled the way it should appear on the printed card.</td></tr>
<tr><td>Initial</td><td>First initial. Needed when two advisors share a last name; harmless otherwise.</td></tr>
<tr><td>Grade</td><td>The grade of the advisees. If an advisory spans grades, separate them with a
semicolon, like <code>11th; 12th</code>. A semicolon is the only thing that splits grades, so a label like <code>12th/PG</code> stays one grade and gets one column.</td></tr>
<tr><td>Count</td><td>How many seats the advisory needs, <b>including the advisor</b>.</td></tr>
</table>
<p>The column order doesn't matter and neither does capitalisation; the tool matches on the
header names. Extra columns are ignored.</p>
<p>Two things worth getting right: the count must include the advisor, and the last name must be
spelled consistently, because that name is what gets printed and what people look for.</p>
</div>

<div data-help="files">
<h2>Files</h2>
<p><b>Save</b> and <b>Save As…</b> — the whole chart: its title, the advisories, and every seat
assignment. This is the file to keep and to send to someone else. It contains names.</p>
<p><b>Save seat layout</b> — the rooms themselves: rows, seat counts, which seats are chairs,
which rows hang their card on a seat. No names. You rarely need this.</p>
<p><b>Choose a working folder…</b>, in Settings, names the folder you keep these files in. The browser
will not tell a web page where a file came from, so until you set this the top of the window shows only the
file name. Once set, it shows <code>folder/name.json</code> and Save As puts new files straight in there.</p>
<p><b>Open…</b> — accepts either kind, and works out which it is. If a file holds both,
both are loaded.</p>
<p>If you open a work file that was built against a different room layout, the tool keeps every
seat it can still place and tells you how many it couldn't. Nothing is silently discarded.</p>
<p>Work is also held in this browser tab as you go, so a reloaded tab recovers. Each tab keeps its own
draft, so Fall and Winter can be open side by side without one overwriting the other. That draft is not
a backup — the saved file is.</p>
<p>In Chrome and Edge, Save writes back to the same file on disk. Other browsers don’t permit that and
download a new copy on every save.</p>
</div>

<div data-help="output">
<h2>What gets printed</h2>
<p><b>Print Alpha List</b> opens a separate window laid out for printing: one column per grade, advisors
alphabetical, with the rows each one occupies. An advisory that spans grades appears in each
of its grades' columns. Print it or save it as PDF from the browser.</p>
<p><b>Download Pew Cards (Word)</b> gives you one Word document per aisle, one card per page, landscape, with
the aisle's colour running across the top of every card. Open them in Word and print.</p>
<p>Cards come out in the order you'd walk the aisle, so a printed stack can be hung from front
to back without sorting.</p>
<p>A row with no one assigned to it gets no card.</p>
</div>
`;
