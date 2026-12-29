"""No external model access. Only a bounded fee experiment is authorized."""
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict
import research as q

class Plan(BaseModel):
    model_config = ConfigDict(extra="forbid",frozen=True)
    baseline: UUID
    goal: Literal["fee_sensitivity"]
    max_runs: Literal[1] = 1
    cost_budget_minor: Literal[0] = 0

def run(plan: Plan, approved: bool):
    if approved is not True:
        raise PermissionError("Approval required")
    base = q.read(str(plan.baseline))
    spec = base["spec"].copy()
    spec["fee"] += 1000
    candidate = q.read(q.execute(spec)["run_id"])
    return {"plan":plan.model_dump(mode="json"),"provider":"local-rule-v1","approved":True,
            "evidence":[(m["run_id"],m["canonical"],m["metrics"]["net"]) for m in (base,candidate)],
            "caveat":"One synthetic month, in sample."}
