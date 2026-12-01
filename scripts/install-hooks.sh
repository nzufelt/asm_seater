#!/usr/bin/env bash
# Run once after cloning. Wires the privacy guard into git so it cannot be forgotten.
set -eu
root="$(git rev-parse --show-toplevel)"
mkdir -p "$root/.git/hooks"

# Call the guard through bash explicitly, so it works even if the executable
# bit was lost (unzipping on macOS commonly strips it).
cat > "$root/.git/hooks/pre-commit" <<'HOOK'
#!/usr/bin/env bash
exec bash "$(git rev-parse --show-toplevel)/scripts/check-no-names.sh"
HOOK

chmod +x "$root/.git/hooks/pre-commit"
chmod +x "$root/scripts/check-no-names.sh" 2>/dev/null || true
echo "pre-commit hook installed"

# Prove it is wired up rather than just assuming.
if [ -x "$root/.git/hooks/pre-commit" ]; then
  echo "verified: .git/hooks/pre-commit is executable"
else
  echo "WARNING: hook is not executable; commits will not be checked" >&2
  exit 1
fi
