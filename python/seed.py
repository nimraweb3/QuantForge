import hashlib, json, random
from pathlib import Path

folder = Path('fixtures/synthetic')
folder.mkdir(exist_ok=True, parents=True)
rng = random.Random(42)
start, hour = 1704067200000000000, 3600000000000
price = 10000
rows = ['open_ns,available_ns,open_ticks,high_ticks,low_ticks,close_ticks,volume_lots']
for i in range(744):
    t = start + i*hour
    close = price + rng.randint(-105, 105) + [18,-13,10,-11,15,-4][i//124]
    high = max(price, close) + rng.randrange(70)
    low = min(price, close) - rng.randrange(70)
    volume = rng.randint(300, 2200)
    rows.append(f'{t},{t+hour},{price},{high},{low},{close},{volume}')
    price = close
data = ('\n'.join(rows)+'\n').encode()
manifest = dict(schema_version=1, dataset_id='a341be11-a35a-4783-a110-e6ea6aa57782',
                source='synthetic seed 42', license='project-generated', symbol='SYN/USD',
                instrument_id='10', interval_s=3600, calendar='24/7 UTC', tick='0.01', lot='1',
                start_ns=str(start), end_ns=str(start+744*hour), rows=744, gaps=[],
                sha256=hashlib.sha256(data).hexdigest())
for name, content in [('bars.csv',data),('manifest.json',json.dumps(manifest,indent=2).encode())]:
    path = folder/name
    if path.exists() and path.read_bytes()!=content:
        raise ValueError('Version conflict, publish under a new ID')
    path.write_bytes(content)
