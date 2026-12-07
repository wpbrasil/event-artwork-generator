#!/usr/bin/env bash
# Builds a self-contained Playground bundle: blueprint.json + plugin zip.
#
#   tools/build-playground-bundle.sh            -> dist/event-artwork-generator-playground.zip
#
# Run it locally with:
#   tools/serve-playground.sh   (rebuilds and serves on a fixed port, 9400)
set -euo pipefail

PLUGIN_DIR="$(cd "$(dirname "$0")/.." && pwd)"
# Fixed folder name inside the zip: the checkout may be called otherwise
# (event-artwork-generator on GitHub Actions).
SLUG="event-artwork-generator"
DIST="$PLUGIN_DIR/dist"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

mkdir -p "$DIST"

# 1. Plugin zip without development files (see .distignore).
EXCLUDES=()
while IFS= read -r line; do
	[[ -z "$line" || "$line" == \#* ]] && continue
	pattern="${line#/}"
	EXCLUDES+=( -x "$SLUG/$pattern" -x "$SLUG/$pattern/*" -x "*/$pattern" )
done < "$PLUGIN_DIR/.distignore"
EXCLUDES+=( -x "$SLUG/dist/*" )
ln -s "$PLUGIN_DIR" "$WORK/$SLUG"
( cd "$WORK" && zip -rq "$WORK/$SLUG.zip" "$SLUG" "${EXCLUDES[@]}" )
cp "$WORK/$SLUG.zip" "$DIST/$SLUG.zip"

# 2. Bundle: same blueprint, but the plugin comes from inside the bundle.
python3 - "$PLUGIN_DIR/playground/blueprint.json" "$WORK/blueprint.json" "$SLUG" <<'PY'
import json, sys
source, target, slug = sys.argv[1:]
blueprint = json.load(open(source))
for step in blueprint["steps"]:
    if step.get("step") == "installPlugin":
        step["pluginData"] = {"resource": "bundled", "path": f"/{slug}.zip"}
json.dump(blueprint, open(target, "w"), indent="\t", ensure_ascii=False)
PY
rm -f "$DIST/event-artwork-generator-playground.zip"
( cd "$WORK" && zip -q "$DIST/event-artwork-generator-playground.zip" blueprint.json "$SLUG.zip" )

echo "Plugin: $DIST/$SLUG.zip"
echo "Bundle: $DIST/event-artwork-generator-playground.zip"
