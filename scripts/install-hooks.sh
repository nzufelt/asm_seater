#!/usr/bin/env bash
# Run once after cloning. Wires the privacy guard into git so it cannot be forgotten.
set -eu
mkdir -p .git/hooks
cat > .git/hooks/pre-commit <<'HOOK'
#!/usr/bin/env bash
exec "$(git rev-parse --show-toplevel)/scripts/check-no-names.sh"
HOOK
chmod +x .git/hooks/pre-commit
echo "pre-commit hook installed"
