#!/usr/bin/env bash
# Creates the GitHub repo, stores the signing key as a secret, pushes, and publishes the first release.
# Needs: gh auth login. Usage: bash scripts/publish.sh [public|private]
set -euo pipefail
cd "$(dirname "$0")/.."
SEE="${1:-private}"
[ -f signing/release.jks ] || { echo "signing/release.jks is missing"; exit 1; }
if git ls-files | grep -q '^signing/'; then echo "The signing key is in git. Stop and remove it first."; exit 1; fi
gh repo create manthan "--$SEE" --source=. --remote=origin --description "A finite, learning-first alternative to the scroll. Android app with an explainable ranking engine."
base64 < signing/release.jks | tr -d '\n' | gh secret set KEYSTORE_B64
sed -n 's/^Keystore password: \([^ ]*\).*/\1/p' signing/README.txt | tr -d '\n' | gh secret set KEYSTORE_PASS
git push -u origin main
git tag -f v1.1.0 && git push origin v1.1.0
gh repo view --json url -q '.url + "/releases"'
