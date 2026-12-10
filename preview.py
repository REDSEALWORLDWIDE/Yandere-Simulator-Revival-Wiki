"""Optional: preview the wiki on your own computer.  Run:  python preview.py
Then open http://localhost:8000   (GitHub does not need this file.)"""
import http.server, json, os, functools
from urllib.parse import urlsplit

ROOT = os.path.dirname(os.path.abspath(__file__))

def listing(folder, ext=""):
    found = []
    for base, _, files in os.walk(os.path.join(ROOT, folder)):
        for f in files:
            if f.lower().endswith(ext) and not f.startswith((".", "_")):
                found.append("/" + os.path.relpath(os.path.join(base, f), ROOT).replace(os.sep, "/"))
    return sorted(found)

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path.endswith("/roster.json"):
            data = json.dumps({"pages": listing("pages", ".ini"), "images": listing("images")}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()

if __name__ == "__main__":
    print("Wiki running at http://localhost:8000  (Ctrl+C to stop)")
    http.server.ThreadingHTTPServer(("127.0.0.1", 8000), functools.partial(Handler, directory=ROOT)).serve_forever()
