import json, os, platform, statistics, subprocess
from pathlib import Path

samples = json.loads(subprocess.check_output(["cargo","run","--release","--example","bench","-p","runner"]))
result=dict(cpu=platform.processor(),os=platform.platform(),threads=os.cpu_count(),
            rust=subprocess.check_output(["rustc","-V"],text=True).strip(),profile="release",
            dataset=json.loads(Path("fixtures/synthetic/manifest.json").read_bytes())["sha256"],
            workload="One million hourly bars cycling fixture prices; monotonic time; SMA 10/30; journal sink; no disk or ingestion. Same process, first sample included.",
            microseconds=samples,median_bars_per_second=round(1e12/statistics.median(samples)))
print(result)
Path("benchmarks/local.json").write_text(json.dumps(result,indent=2))
