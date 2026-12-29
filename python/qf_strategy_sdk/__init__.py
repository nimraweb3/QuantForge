import io
import pyarrow as pa
import polars as pl

SCHEMA = pa.schema([(k,pa.int64(),False) for k in
                    ("instrument_id","available_ns","signal_id","target_qty_lots")],
                   metadata={b"qf":b"signals_v1"})

def signals(data, fast=10, slow=30, lots=50):
    if not 0 < fast < slow or lots<1:
        raise ValueError("Invalid windows or target")
    if not data["available_ns"].is_sorted() or data["available_ns"].n_unique()!=len(data):
        raise ValueError("Invalid signal clock")
    price = pl.col("close_ticks")
    target = (price.rolling_mean(fast)>price.rolling_mean(slow)).fill_null(False)
    frame = data.select(pl.lit(10).alias("instrument_id"),"available_ns",
                        pl.int_range(1,pl.len()+1).alias("signal_id"),
                        pl.when(target).then(lots).otherwise(0).alias("target_qty_lots"))
    table = frame.to_arrow().cast(SCHEMA)
    out = io.BytesIO()
    with pa.ipc.new_file(out,SCHEMA) as writer:
        writer.write_table(table)
    return out.getvalue()
