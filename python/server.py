"""Single-user loopback adapter for machines without external packages."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from pathlib import Path
import csv
import json
import uuid
import subprocess
import threading
import research as q

WEB = Path("apps/terminal/static")
LOCK = threading.Lock()


class Server(BaseHTTPRequestHandler):
    def send(self, data, kind="application/json", status=200):
        body = data if isinstance(data,bytes) else q.encode(data)
        self.send_response(status)
        self.send_header("Content-Type",kind)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        host = self.headers.get("Host")
        if host not in ("localhost:8787","127.0.0.1:8787"):
            return self.send({},status=403)
        path = urlsplit(self.path).path
        try:
            if self.command=="POST":
                if (self.headers.get("Origin") not in (None,"http://"+host)
                    or self.headers.get_content_type()!="application/json" or path!="/v1/runs"):
                    return self.send({},status=403)
                size = int(self.headers.get("Content-Length","0"))
                if not 0<size<=2048:
                    raise ValueError("Invalid size")
                key = str(uuid.UUID(self.headers.get("Idempotency-Key","")))
                with LOCK:
                    result = q.execute(json.loads(self.rfile.read(size)),key)
                return self.send({"run_id":result["run_id"],"state":"succeeded"},status=201)
            if path=="/v1/datasets":
                return self.send([q.MANIFEST])
            if path=="/v1/bars":
                return self.send(list(csv.DictReader((q.DATA/"bars.csv").read_text().splitlines())))
            if path=="/v1/runs":
                runs = sorted(q.RUNS.glob("*/manifest.json"),key=lambda p:p.stat().st_mtime_ns,reverse=True)
                return self.send([q.read(p.parent.name) for p in runs if not p.parent.name.startswith(".")][:100])
            if path.startswith("/v1/runs/"):
                parts = path.split("/")
                key = str(uuid.UUID(parts[3]))
                if parts[4:]==["export.zip"]:
                    q.read(key)
                    return self.send((q.RUNS/key/"export.zip").read_bytes(),"application/zip")
                return self.send(q.read(key,True)|{"state":"succeeded"})
            if path=="/depth.json":
                return self.send((WEB/"depth.json").read_bytes())
            if path in ("/sculpture.js","/terrain.js","/allocation.js","/terminal.js","/terminal.css"):
                return self.send((WEB/path[1:]).read_bytes(),"text/javascript" if path.endswith("js") else "text/css")
            if path.startswith("/v1/"):
                return self.send({},status=404)
            return self.send(Path("apps/terminal/offline.html").read_bytes(),"text/html; charset=utf-8")
        except FileNotFoundError:
            self.send({},status=404)
        except FileExistsError:
            self.send({"error":"Key conflict"},status=409)
        except (ValueError,TypeError,RecursionError):
            self.send({"error":"Check parameters, fast < slow and dataset integrity."},status=422)
        except subprocess.SubprocessError:
            self.send({"error":"Engine failed"},status=500)

    do_POST = do_GET


if __name__=="__main__":
    print("QuantForge at http://127.0.0.1:8787",flush=True)
    httpd = ThreadingHTTPServer(("127.0.0.1",8787),Server)
    import sys
    if "--open" in sys.argv:
        import webbrowser
        webbrowser.open("http://127.0.0.1:8787")
    httpd.serve_forever()
