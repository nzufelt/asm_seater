#!/usr/bin/env bash
# Gathers everything a push would publish into one text file, for the real-name check in
# tools/anonymize.html: every change in every commit, and every commit message.
# The output folder, name-check/, is git-ignored. Run from anywhere inside the repo.
set -eu
root="$(git rev-parse --show-toplevel)"
mkdir -p "$root/name-check"
out="$root/name-check/everything-published.txt"
git -C "$root" log --all -p --text --no-color --no-ext-diff --format='commit %H%n%an%n%n%B' > "$out"
echo "Wrote $out ($(wc -l < "$out" | tr -d ' ') lines, $(git -C "$root" rev-list --all --count) commits)."
echo "Next: open tools/anonymize.html, choose your real files and this one, click \"Check for real names\"."
