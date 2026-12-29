import base64
import csv
from pathlib import Path
import research as q

web = Path("apps/terminal")
html = (web/"offline.html").read_text(encoding="utf8")
ids = [str(q.uuid.UUID(int=i)) for i in (3,1,2)]
data = dict(runs=[q.read(k,True) for k in ids],
            bars=list(csv.DictReader((q.DATA/"bars.csv").read_text().splitlines())),
            exports={k:"data:application/zip;base64,"+base64.b64encode((q.RUNS/k/"export.zip").read_bytes()).decode() for k in ids})
html = html.replace('<link rel="stylesheet" href="/terminal.css">','<style>'+(web/"static/terminal.css").read_text(encoding="utf8")+'</style>')
html = html.replace('<script type="module" src="/terminal.js"></script>', '<script>window.QF='+q.encode(data).decode()+'</script><script type="module">'+(web/"static/terminal.js").read_text(encoding="utf8")+'</script>')
Path(".local/QuantForge.html").write_text(html,encoding="utf8")
