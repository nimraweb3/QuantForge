import io
import numpy as np
import polars as pl
from scipy.stats import spearmanr
import cvxpy as cp
from qf_strategy_sdk import signals
import json


def columnar(files):
    result = {}
    for name,raw in files.items():
        if not name.endswith(".csv"):
            continue
        columns = raw.splitlines()[0].decode().split(",")
        schema = {c:pl.String if c in ("kind","side") else pl.Int64 for c in columns}
        frame = pl.read_csv(io.BytesIO(raw),schema=schema)
        out = io.BytesIO()
        frame.write_parquet(out,compression="zstd")
        result[name[:-4]+".parquet"] = out.getvalue()
        if name=="bars.csv":
            s=json.loads(files["spec.json"])
            if s["strategy"]=="sma":
                result["signals.arrow"]=signals(frame,s["fast"],s["slow"],s["lots"])
    return result


def factors(path, window=24):
    price = pl.col("close_ticks")
    data = (pl.scan_parquet(path).sort("available_ns")
            .select("available_ns",price.pct_change(window).alias("momentum"),
                    (-price.pct_change(window)).alias("reversion"),
                    price.pct_change().shift(-1).alias("forward")).drop_nulls().collect())
    return data, spearmanr(data["momentum"].to_numpy(),data["forward"].to_numpy()).statistic


def portfolio(returns, maximum=1.0, risk=5):
    x = np.asarray(returns,dtype=float)
    if x.ndim!=2 or len(x)<2 or not np.isfinite(x).all() or risk<0:
        raise ValueError("Invalid sample")
    n = x.shape[1]
    w = cp.Variable(n)
    cov = np.atleast_2d(np.cov(x,rowvar=False))
    problem = cp.Problem(cp.Maximize(x.mean(axis=0)@w-risk*cp.quad_form(w,cov)),
                         [w>=0,w<=maximum,cp.sum(w)==1])
    problem.solve(solver="CLARABEL")
    if problem.status!="optimal" or abs(sum(w.value)-1)>1e-6 or min(w.value)<-1e-6 or max(w.value)>maximum+1e-6:
        raise ValueError("Infeasible portfolio")
    return w.value, np.full(n,1/n)


def walk_forward(n, train, test, embargo=1):
    if min(train,test)<1 or embargo<0:
        raise ValueError("Invalid split")
    for i in range(train+embargo,n-test+1,test):
        yield slice(i-embargo-train,i-embargo),slice(i,i+test)
