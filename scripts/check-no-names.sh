#!/usr/bin/env bash
# Blocks real seating data from being committed. Needs no list of names:
# it rejects by filename pattern and by file shape.
set -u
staged=$(git diff --cached --name-only)
fail=0

for f in $staged; do
  case "$f" in
    *_work.json|*_roster.csv|*Scenario_*.json|*BUGGED*|*Fall_to_Winter_*|ASM_20*.json)
      echo "BLOCKED  $f  — looks like real seating data"; fail=1 ;;
  esac
done

# any staged JSON carrying an advisories array with display names
for f in $staged; do
  case "$f" in
    *.json)
      if git show ":$f" 2>/dev/null | grep -q '"advisories"' \
         && git show ":$f" 2>/dev/null | grep -q '"display"'; then
        echo "BLOCKED  $f  — contains an advisories list with names"; fail=1
      fi ;;
  esac
done

if [ "$fail" -ne 0 ]; then
  echo
  echo "Nothing was committed. Move these out of the repo; see docs/for-nick/privacy.md."
  exit 1
fi
echo "privacy check: clean"
