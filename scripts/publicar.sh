#!/usr/bin/env bash
# Construye un commit de Pages solo con los ficheros públicos versionados.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
git fetch origin main gh-pages
if [[ $(git branch --show-current) != main || $(git rev-parse HEAD) != $(git rev-parse origin/main) || -n $(git status --porcelain) ]]; then
  echo "Publica primero los cambios de main en origin y deja el árbol limpio." >&2
  exit 1
fi
node scripts/index.mjs --check
node --test

base=$(git rev-parse origin/gh-pages)
temp=$(mktemp -d)
trap 'rm -f "$temp/index" "$temp/index.lock"; rmdir "$temp"' EXIT
export GIT_INDEX_FILE="$temp/index"
git read-tree --empty
git ls-tree -rz HEAD -- .nojekyll index.html recipe.html assets data/recipes data/recipes-index.json |
  git update-index -z --index-info
tree=$(git write-tree)
if [[ $tree == "$(git rev-parse "$base^{tree}")" ]]; then
  echo "La web ya está actualizada."
  exit 0
fi
commit=$(git commit-tree "$tree" -p "$base" -m "Publicar el recetario de $(git rev-parse --short HEAD)")
git push origin "$commit:refs/heads/gh-pages"
