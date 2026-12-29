"""Run with uv run python tests/columnar.py after building runner."""
from pathlib import Path
import os
import sys
import tempfile
sys.path.insert(0,"python")
import numpy as np
import pyarrow as pa
import research as q
from qf_strategy_sdk import SCHEMA
from qf_research import factors, portfolio, walk_forward
from qf_agent import Plan, run

with tempfile.TemporaryDirectory() as temp:
    q.RUNS=Path(temp)
    os.environ["QF_COLUMNAR"]="1"
    m=q.execute({})
    folder=q.RUNS/m["run_id"]
    table=pa.ipc.open_file(str(folder/"signals.arrow")).read_all()
    assert table.schema.equals(SCHEMA,check_metadata=True)
    assert len(table)==744
    rows,ic=factors(folder/"bars.parquet")
    assert len(rows)==719 and np.isfinite(ic)
    weights,base=portfolio([[0,.02],[.01,.02],[.02,-.01]],.65)
    assert abs(weights.sum()-1)<1e-6 and np.allclose(base,[.5,.5])
    assert all(x.stop<y.start for x,y in walk_forward(744,168,48))
    plan=Plan(goal="fee_sensitivity",baseline=m["run_id"])
    try:
        run(plan,False)
    except PermissionError:
        pass
    else:
        raise AssertionError("approval bypass")
    assert len(run(plan,True)["evidence"])==2
