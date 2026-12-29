"""Single-workspace service adapter with fenced attempt publication."""
import os
import subprocess
import sys
import time
import traceback
import boto3
import psycopg
from psycopg.types.json import Jsonb
import clickhouse_connect
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
import research as q

provider = TracerProvider()
if os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT"):
    provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
tracer = provider.get_tracer("qf.worker")
db = psycopg.connect(os.environ["DATABASE_URL"],autocommit=True)
s3 = boto3.client("s3",endpoint_url="http://store:9000",region_name="us-east-1")
bucket = "quantforge"
if bucket not in [b["Name"] for b in s3.list_buckets()["Buckets"]]:
    s3.create_bucket(Bucket=bucket)


def claim():
    with db.transaction():
        row = db.execute("""
          SELECT r.id,r.spec,j.attempt FROM job j JOIN run r ON r.id=j.run_id
          WHERE r.state IN ('queued','running') AND j.ready_at<=now()
          AND (j.lease_until IS NULL OR j.lease_until<now())
          ORDER BY r.created_at LIMIT 1 FOR UPDATE OF r,j SKIP LOCKED
        """).fetchone()
        if not row:
            return
        key,spec,attempt = row
        if attempt>=3:
            db.execute("UPDATE run SET state='failed' WHERE id=%s",(key,))
            return
        token = db.execute("""UPDATE job SET fencing_token=fencing_token+1,attempt=attempt+1,
                            lease_until=now()+interval '90 seconds' WHERE run_id=%s RETURNING fencing_token""",
                           (key,)).fetchone()[0]
        db.execute("UPDATE run SET state='running' WHERE id=%s",(key,))
        return str(key),spec,token


def project(key,token,rows):
    ch = clickhouse_connect.get_client(host="analytics",username="qf",password=os.environ["CLICKHOUSE_PASSWORD"])
    for name,kind,columns in [("run_equity","mark",["event_ns","nav_atoms","cash_atoms"]),
                              ("run_fills","fill",["event_ns","order_id","side","price_ticks","quantity_lots","fee_atoms"])]:
        data = [[key,token,*[r[c] if c=="side" else int(r[c]) for c in columns]] for r in rows if r["kind"]==kind]
        if data:
            ch.insert(name,data,column_names=["run_id","generation",*columns])


def work(key,spec,token):
    root = q.RUNS/key/str(token)
    with tracer.start_as_current_span("replay") as span:
        span.set_attribute("run.id",key)
        span.set_attribute("job.token",token)
        subprocess.run([sys.executable,"python/research.py"],input=q.encode(spec),check=True,
                       timeout=45,env={"PATH":os.environ["PATH"],"QF_ID":key,"QF_COLUMNAR":"1",
                                       "QF_RUNS":str(root)},stdout=subprocess.DEVNULL)
    path = root/key
    archive = (path/"export.zip").read_bytes()
    manifest = q.json.loads((path/"manifest.json").read_bytes())
    rows = list(q.csv.DictReader((path/"ledger.csv").read_text().splitlines()))
    obj = f"runs/{key}/{token}/export.zip"
    s3.put_object(Bucket=bucket,Key=obj,Body=archive)
    if q.sha(s3.get_object(Bucket=bucket,Key=obj)["Body"].read())!=q.sha(archive):
        raise ValueError("Upload mismatch")
    manifest.update(generation=token,archive_sha256=q.sha(archive),uri="s3://"+bucket+"/"+obj,
                    metrics=q.json.loads((path/"metrics.json").read_bytes()))
    published = db.execute("""UPDATE run r SET state='succeeded',summary=%s,events=%s,archive=%s
        FROM job j WHERE r.id=j.run_id AND r.id=%s AND j.fencing_token=%s
        AND j.lease_until>clock_timestamp() AND r.state='running' RETURNING r.id""",
        (Jsonb(manifest),Jsonb(rows),archive,key,token)).fetchone()
    if published:
        project(key,token,rows)


while True:
    try:
        job = claim()
        if job:
            work(*job)
        else:
            time.sleep(1)
    except psycopg.OperationalError:
        raise
    except Exception:
        traceback.print_exc()
        time.sleep(3)
