import base64
import csv
import json
import tempfile
from pathlib import Path
import research as q

web = Path("apps/terminal")
html = (web/"offline.html").read_text(encoding="utf8")
ids = [str(q.uuid.UUID(int=i)) for i in (3,1,2)]
data = dict(runs=[q.read(k,True) for k in ids],
            bars=list(csv.DictReader((q.DATA/"bars.csv").read_text().splitlines())),
            exports={k:"data:application/zip;base64,"+base64.b64encode((q.RUNS/k/"export.zip").read_bytes()).decode() for k in ids})
# Generate fee curves in temporary storage, keeping the user's run list intact.
data["depth"] = json.loads((web/"static/depth.json").read_bytes())
data["fees"] = {}
original = q.RUNS
with tempfile.TemporaryDirectory() as temp:
    try:
        q.RUNS = Path(temp)
        for run in data["runs"]:
            spec = run["spec"]
            group = spec["strategy"]
            if group in data["fees"]:
                continue
            points = []
            for fee in (0, 500, 1000, 1500, 2000, 2500, 3000, 4000, 5000):
                key = str(q.uuid.uuid5(q.uuid.NAMESPACE_URL, group + str(fee)))
                report = q.read(q.execute(spec | {"fee": fee}, key)["run_id"])
                points.append(dict(fee=fee, metrics=report["metrics"], digest=report["canonical"],
                                   run_id=key, spec=report["spec"]))
            data["fees"][group] = points
    finally:
        q.RUNS = original

for baseline in data["runs"]:
    spec = baseline["spec"]
    matching = next(p for p in data["fees"][spec["strategy"]] if p["spec"] == spec)
    if matching["digest"] != baseline["canonical"] or matching["metrics"] != baseline["metrics"]:
        raise ValueError("Sweep and baseline disagree")

html = html.replace('<link rel="stylesheet" href="/terminal.css">','<style>'+(web/"static/terminal.css").read_text(encoding="utf8")+'</style>')
html = html.replace('<script type="module" src="/terminal.js"></script>', '<script>window.QF='+q.encode(data).decode()+'</script><script type="module">'+(web/"static/terminal.js").read_text(encoding="utf8")+'</script>')
html = html.replace("import allocation from './allocation.js'", (web/"static/allocation.js").read_text(encoding="utf8").replace("export default allocation", ""))
html = html.replace("import {mountain} from './terrain.js'", (web/"static/terrain.js").read_text(encoding="utf8").replace("export function", "function"))
html = html.replace("import {sculpture} from './sculpture.js'", (web/"static/sculpture.js").read_text(encoding="utf8").replace("export function", "function"))
Path(".local/QuantForge.html").write_text(html,encoding="utf8")
