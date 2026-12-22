#!/usr/bin/env bash
# Rebuilds the Playground bundle and serves it on a fixed port, so the
# browser keeps the saved form (localStorage is per origin, port included).
# Stops an earlier Playground server on the same port first.
#
#   tools/serve-playground.sh            -> http://127.0.0.1:9400
#   PORT=9500 tools/serve-playground.sh  -> another port
set -euo pipefail

PLUGIN_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-9400}"

# A Playground server from an earlier run still holding the port is stopped,
# so running this always serves the latest code. Anything else on the port
# is left alone.
old_pids="$(pgrep -f "wp-playground-cli server --port=$PORT( |$)" || true)"
if [[ -n "$old_pids" ]]; then
	echo "Stopping the Playground server already on port $PORT (pid $(echo $old_pids))."
	kill $old_pids
	for _ in $(seq 1 20); do
		pgrep -f "wp-playground-cli server --port=$PORT( |$)" >/dev/null || break
		sleep 0.5
	done
fi
# Bash's own /dev/tcp works on Linux and macOS (which has no `ss`).
if (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; then
	echo "Port $PORT is in use by another program. Try: PORT=9500 $0" >&2
	exit 1
fi

"$PLUGIN_DIR/tools/build-playground-bundle.sh"
cd "$PLUGIN_DIR"
exec npx @wp-playground/cli server --port="$PORT" --blueprint=dist/event-artwork-generator-playground.zip
