#!/usr/bin/env python3
"""Serve the repo on http://localhost:8000 with caching turned off.

Same as `python3 -m http.server 8000`, plus `Cache-Control: no-store`, so the browser never
reuses an old copy of a file you just changed. Without it, test.html can quietly run
yesterday's code. Run from the repo root:  python3 scripts/serve.py  [port, default 8000]
"""
import http.server, sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    http.server.ThreadingHTTPServer(("", port), NoCache).serve_forever()
