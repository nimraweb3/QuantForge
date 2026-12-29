"""Deterministic worker. All paths are relative to repository root."""
import csv
import hashlib
import io
import json
import math
import os
from pathlib import Path
import statistics as stats
import subprocess
import sys
import uuid
import zipfile

DATA = Path("fixtures/synthetic")
RUNS = Path(os.getenv("QF_RUNS", ".local/runs-v2"))
BIN = Path("target/release/runner" + (".exe" if os.name == "nt" else ""))
MANIFEST = json.loads((DATA/"manifest.json").read_bytes())
DEFAULT = dict(strategy="sma", fast=10, slow=30, cash=1000000, fee=1000, slip=200,
               latency=1000000, cap=10000, lots=50, tif="gtc")


def encode(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def validate(spec):
    if not isinstance(spec, dict) or spec.keys()-DEFAULT.keys():
        raise ValueError("Unknown parameters")
    s = DEFAULT | spec
    for k, lo, hi in [("fast",1,499),("slow",2,500),("cash",1,10**12),("slip",0,50000),
                      ("fee",0,50000),("latency",1,86400000000000),("cap",1,10**6),("lots",1,10**6)]:
        if type(s[k]) is not int or not lo <= s[k] <= hi:
            raise ValueError(f"{k} must be an integer between {lo} and {hi}")
    if s["strategy"] not in ("sma","hold") or s["tif"] not in ("gtc","ioc") or s["fast"] >= s["slow"]:
        raise ValueError("Choose SMA or hold, fast < slow, GTC or IOC")
    return s


def metrics(marks, fills, cash):
    nav = [cash]+[int(m["nav_atoms"]) for m in marks]
    r = [b/a-1 for a,b in zip(nav,nav[1:])]
    vol = stats.stdev(r) if len(r)>1 else None
    peak = cash
    dd = 0
    for v in nav:
        peak = max(peak,v)
        dd = min(dd,v/peak-1)
    losses = sorted(-x for x in r)
    var = losses[math.ceil(.95*len(r))-1]
    last = marks[-1]
    return dict(net=nav[-1]/cash-1, drawdown=dd, volatility=vol*math.sqrt(8760) if vol else None,
                sharpe=stats.mean(r)/vol*math.sqrt(8760) if vol else None, var95=var,
                cvar95=stats.mean(x for x in losses if x>=var), fills=len(fills),
                fees=last["fees"], realized=last["realized"],
                unrealized=str(nav[-1]-int(last["cash_atoms"])-int(last["basis"])),
                turnover=sum(int(f["price_ticks"])*int(f["quantity_lots"]) for f in fills)/cash)


def execute(spec, key=None):
    s = validate(spec)
    key = str(uuid.UUID(key)) if key else str(uuid.uuid4())
    dest = RUNS/key
    if dest.exists():
        old = read(key)
        if old["spec"] != s:
            raise FileExistsError("Conflicting key")
        return old
    raw = (DATA/"bars.csv").read_bytes()
    if sha(raw) != MANIFEST["sha256"]:
        raise ValueError("Dataset checksum mismatch")
    stage = RUNS/(".stage-"+str(uuid.uuid4()))
    stage.mkdir(parents=True)
    (stage/"bars.csv").write_bytes(raw)
    journal = subprocess.check_output([str(BIN),str(stage/"bars.csv"),*[str(s[k]) for k in DEFAULT]],
                                      timeout=15, stderr=subprocess.PIPE)
    rows = list(csv.DictReader(io.StringIO(journal.decode())))
    marks = [r for r in rows if r["kind"]=="mark"]
    fills = [r for r in rows if r["kind"]=="fill"]
    orders = [r for r in rows if r["kind"] not in ("mark","fill")]
    files = {"ledger.csv":journal,"bars.csv":raw,"spec.json":encode(s),
             "metrics.json":encode(metrics(marks,fills,s["cash"])), "dataset.json":encode(MANIFEST)}
    for name, records in [("equity",marks),("fills",fills),("orders",orders)]:
        buf = io.StringIO()
        writer = csv.DictWriter(buf, fieldnames=rows[0],lineterminator="\n")
        writer.writeheader()
        writer.writerows(records)
        files[name+".csv"] = buf.getvalue().encode()
    if os.getenv("QF_COLUMNAR")=="1":
        from qf_research import columnar
        files.update(columnar(files))
    manifest = dict(schema_version=1,run_id=key,model="bar_v1",dataset=MANIFEST,spec=s,
                    engine_sha256=sha(BIN.read_bytes()),spec_hash=sha(encode(s)),
                    canonical=sha(encode(s)+raw+journal),
                    artifacts={n:sha(v) for n,v in files.items()})
    files["manifest.json"] = encode(manifest)
    with zipfile.ZipFile(stage/"export.zip","w",zipfile.ZIP_DEFLATED) as z:
        for n,v in files.items():
            (stage/n).write_bytes(v)
            z.writestr(n,v)
    stage.rename(dest)
    return manifest


def read(key, full=False):
    path = RUNS/str(uuid.UUID(key))
    m = json.loads((path/"manifest.json").read_bytes())
    for n,digest in m["artifacts"].items():
        if sha((path/n).read_bytes())!=digest:
            raise ValueError("Corrupt artifact")
    m["metrics"] = json.loads((path/"metrics.json").read_bytes())
    if full:
        m["events"] = list(csv.DictReader((path/"ledger.csv").read_text().splitlines()))
    return m


if __name__=="__main__":
    if sys.argv[1:]==["seed"]:
        for i,params in enumerate([{"fee":2500},{"strategy":"hold"},{}],1):
            print(execute(params,str(uuid.UUID(int=i)))["canonical"])
    else:
        print(json.dumps(execute(json.load(sys.stdin) if len(sys.argv)==1 else
                                 json.loads(Path(sys.argv[1]).read_bytes()),
                                 os.getenv("QF_ID"))))
