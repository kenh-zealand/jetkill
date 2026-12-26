#!/usr/bin/env python3
"""Lille webserver til Jetkill. Som `python3 -m http.server`, men beder browseren om
ikke at gemme filerne, så en opdatering af spillet altid ses med det samme."""
import http.server
import sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *args):
        pass

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8100
http.server.ThreadingHTTPServer(('127.0.0.1', port), NoCache).serve_forever()
