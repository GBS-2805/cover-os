#!/usr/bin/env bash
# Serve the build handoff page and the artifacts it links to.
# Usage: scripts/serve-handoff.sh [port]   (default 3000)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${1:-3000}"
exec python3 - "$ROOT" "$PORT" <<'PY'
import http.server
import os
import socketserver
import sys

root, port = sys.argv[1], int(sys.argv[2])
os.chdir(root)


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/":
            self.send_response(302)
            self.send_header("Location", "/handoff/")
            self.end_headers()
            return
        super().do_GET()

    def log_message(self, fmt, *args):
        pass


socketserver.TCPServer.allow_reuse_address = True
with http.server.ThreadingHTTPServer(("0.0.0.0", port), Handler) as httpd:
    print(f"handoff: http://localhost:{port}/handoff/", flush=True)
    httpd.serve_forever()
PY
