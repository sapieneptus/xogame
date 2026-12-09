#!/usr/bin/env bash
# Usage: stage-game.sh <game_dir> <out_dir> [--perf]
# Copies a game folder into <out_dir> the way the player app bundles it.
#  - leaves out tests, screenshots, node_modules, .git
#  - adds kit/kit.js from kit/web/kit if the game folder has no copy
#  - --perf: also downloads PixiJS 7.4.2 from npm into vendor/pixi.min.js (the app has no network)
set -euo pipefail
game="${1:?game dir}"; out="${2:?out dir}"; perf="${3:-}"
repo="$(cd "$(dirname "$0")/../../.." && pwd)"
[ -f "$game/index.html" ] || { echo "No index.html in $game" >&2; exit 1; }
rm -rf "$out"; mkdir -p "$out"
tar -C "$game" --exclude=tests --exclude=.test-output --exclude=node_modules --exclude=.git -cf - . | tar -C "$out" -xf -
if [ ! -f "$out/kit/kit.js" ] && [ -f "$repo/kit/web/kit/kit.js" ] && grep -q 'kit/kit.js' "$out/index.html"; then
  mkdir -p "$out/kit"; cp "$repo/kit/web/kit/kit.js" "$out/kit/kit.js"
fi
if [ "$perf" = "--perf" ]; then
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
  (cd "$tmp" && npm pack pixi.js@7.4.2 --silent >/dev/null && tar -xzf pixi.js-7.4.2.tgz package/dist/pixi.min.js)
  mkdir -p "$out/vendor"; cp "$tmp/package/dist/pixi.min.js" "$out/vendor/pixi.min.js"
  echo "Vendored PixiJS 7.4.2 ($(wc -c < "$out/vendor/pixi.min.js") bytes)"
fi
echo "Staged $game -> $out ($(find "$out" -type f | wc -l) files)"
