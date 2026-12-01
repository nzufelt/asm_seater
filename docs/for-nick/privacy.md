# Privacy

## The rule

**The app goes on the internet. The data never does.**

That separation already exists in the design and is the whole answer. The app is a static
site that contains no names: the only data baked into it is the room layout — rows, seat
counts, chairs, aisles — which has no person in it. Real seating files live on your computers
and are opened from disk by the browser. Nothing is uploaded, there is no server, and the page
makes no network requests once loaded.

So **the repository should be public.** That is not a compromise: the app contains no names,
and on GitHub's free plan Pages only publishes from a public repository. Public is both safe
and required here.

## What must never be committed

Anything with advisor surnames in it:

- the document file for an academic year (`ASM_2026-27.json` and successors)
- any roster CSV
- the reconstructed-changes file and the bugged-rotation file
- **the three test scenarios** — they look harmless but reference advisories by id, and the
  ids are derived from real surnames

`.gitignore` covers these by pattern. Note what gitignore does *not* do: it only stops files
being added. A file already committed stays in history forever, and making the repo private
afterwards does not remove it from clones that already exist. If names ever land in a commit,
the clean fix is to delete the repo and start a new one — simpler and more certain than
rewriting history.

## What is safe to commit

- `data/ASM_seat_layout.json` — rooms only, verified name-free
- `legacy/index.html` — verified name-free; its built-in layout is the file above, its help
  text and CSV template use invented names
- all of `docs/` — examples use invented names

These were checked by matching every real advisor surname against every file. Re-run that
check before the first push, and again if anyone edits the help text.

## Synthetic fixtures (done)

Regression tests want realistic data in the repo, and the real scenarios cannot go there. So
`tools/anonymize.html` turns the real year file and scenarios into synthetic copies (invented
names; the same seats, counts, grades and alphabetical order) in `test/fixtures/`. Nick runs it
locally; Claude only ever sees its output. `test.html` uses those copies.

## What happened before the first push (2026-12-01)

The real-name check (`scripts/prepare-name-check.sh`, then "Check for real names" in
`tools/anonymize.html`) found **one line of help text containing real names**. It had been there
since the very first commit, in `legacy/index.html`, and was carried into `index.html` and then
`src/help.js`. Nothing had been pushed, so it was never public.

How it was handled:

- Nick replaced the names with invented ones himself. Claude never saw them: it located the line
  by position and handled it only through files, never displaying it.
- With Nick's decision (the "don't rewrite history" rule exists to protect what is already
  public, and nothing was), every one of the 46 commits was rewritten to carry the corrected line,
  using `git filter-branch`. Git's backup of the old history was then erased, so the old line is
  in no git object on Nick's Mac. Scratch copies were deleted and the old line was confirmed absent
  from the repo, temp folders and Claude's own files and transcripts.
- Every commit ID changed. Docs were updated; old commit **messages** still mention the IDs they
  had before, so an ID quoted in an old message may not match.
- The check is run again on the rewritten history, and must come back clean, before anything is
  pushed.

The lesson: "examples use invented names" was the intent, but one example matched real people.
**Run the real-name check before any push where real names could plausibly appear**: help text
or docs you wrote or pasted, anything copied or derived from the real files, or a change to the
anonymizer. Text Claude writes from scratch cannot contain names it has never seen, so it does
not need the check.

## On GitHub Pages and private repositories

Worth knowing even though it does not apply here, because the common assumption is wrong:

- On the free plan, Pages only publishes from a **public** repository.
- Publishing from a private repository needs a paid plan, and **the site is still public**.
  Repository visibility and site visibility are separate settings.
- A genuinely private site requires GitHub Enterprise Cloud with Pages access control.

GitHub's own documentation says Pages sites are publicly available on the internet even when
the repository is private. So "make the repo private" is not a privacy measure for anything
that ends up in the published output. Keeping the data out of the repo is.

Sources: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## The decision that actually matters

Where the shared data folder lives. That is a school-data question, not a GitHub one — use
whatever your school already approves for student-adjacent information. The tool is indifferent.
