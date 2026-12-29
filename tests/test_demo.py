import tempfile
import unittest
from pathlib import Path
import sys
sys.path.insert(0,"python")
import research as q

class Replay(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        old = q.RUNS
        self.addCleanup(setattr,q,"RUNS",old)
        q.RUNS = Path(tmp.name)

    def test_repeat(self):
        m = q.execute({})
        self.assertEqual(m["canonical"], q.execute({})["canonical"])
        self.assertRaises(FileExistsError,q.execute,{"fast":2},m["run_id"])
        rows = q.read(m["run_id"],True)["events"]
        self.assertEqual(sum(r["kind"]=="mark" for r in rows),744)
        for r in rows:
            self.assertGreaterEqual(int(r["cash_atoms"]),int(r["reserved"]))
            self.assertGreaterEqual(int(r["position"]),int(r["held"]))
        (q.RUNS/m["run_id"]/"ledger.csv").write_bytes(b"broken")
        self.assertRaises(ValueError,q.read,m["run_id"])

    def test_rejections(self):
        self.assertRaises(ValueError,q.execute,{"fast":60})
        m=q.read(q.execute({"cash":1})["run_id"])
        self.assertIsNone(m["metrics"]["sharpe"])
        self.assertEqual(m["metrics"]["fills"],0)
