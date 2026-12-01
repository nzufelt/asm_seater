# Publishing

The app is live at **https://nzufelt.github.io/asm_seater/**. Your colleague uses that link.

## The one thing to know

**Pushing to `main` publishes.** GitHub Pages rebuilds the site from `main` within a minute or
two of every push. There is no separate "release" step, so what is pushed is what she gets.

The repository is public, and so is **everything in it**, not just the app: the docs, the tests,
the synthetic fixtures, the frozen original (`legacy/index.html`) and the anonymizer page. All of
it is name-free by design. Real seating files never go in the repo (see `privacy.md`).

## Before you push

1. **Run the tests.** In a terminal in the repo folder:

   ```
   python3 scripts/serve.py
   ```

   then open http://localhost:8000/test.html and wait for "All checks passed".
2. **If real names could plausibly appear, run the real-name check**: help text or docs you
   wrote or pasted, anything copied or derived from the real files, or a change to the
   anonymizer. (Text Claude wrote from scratch does not need it.) Run
   `scripts/prepare-name-check.sh`, then open `tools/anonymize.html`, choose your real files and
   `name-check/everything-published.txt`, and click "Check for real names". Look through the lines
   it shows. It once caught real names in inherited help text (see `privacy.md`).
3. Push:

   ```
   git push
   ```

   Claude can run this for you, but GitHub's login is yours. The token is saved in your Mac's
   keychain after the first time.

## After you push

Open the live site's own test page, **https://nzufelt.github.io/asm_seater/test.html**, and check
it passes there too. It compares the published app with the published original, on the synthetic
data.

## If something goes wrong

- **The site shows an old version.** Two separate delays add up:
  1. GitHub takes a minute or two to rebuild after a push. Repo → **Actions** shows the "pages
     build and deployment" run and whether it finished.
  2. Then **browsers may keep using files they already have for up to 10 minutes** (GitHub sends
     `max-age=600`). During that window a browser can even mix old and new files. A normal
     reload does not always fix it; a hard reload (⌘⇧R) did not reliably fix it in testing.
     Waiting 10 minutes does.

  So: after a push that your colleague will notice, tell her to use the new version 15 minutes
  later, and wait the same before checking the live test page yourself.
- **A push broke something.** Ask Claude to revert the commit and push again. The fix is live as
  soon as Pages rebuilds.
- **The GitHub login fails with 403.** The token can't write to the repo. A classic token with the
  `repo` box ticked worked; a fine-grained token needs "Contents: Read and write" for `asm_seater`.

## Why Save works on the live site

The live site is served over https, so the browser lets the app write straight back to the file
you opened (Save) and remember a working folder (Settings). That does not work when the page is
opened as a local file. It needs Chrome or Edge; other browsers download a fresh copy on every
Save instead.
