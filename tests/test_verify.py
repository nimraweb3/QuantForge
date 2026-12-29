import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
sys.path.insert(0, "python")
import research as q
from verify import verify


class Verification(unittest.TestCase):
    def test_replay_detects_rehashed_tamper(self):
        with tempfile.TemporaryDirectory() as tmp:
            original = q.RUNS
            try:
                q.RUNS = Path(tmp)
                report = q.execute({})
                path = q.RUNS / report["run_id"] / "export.zip"
                self.assertEqual(verify(path)["canonical"], report["canonical"])
                with zipfile.ZipFile(path) as archive:
                    files = {n: archive.read(n) for n in archive.namelist()}
                files["fills.csv"] += b"fake"
                for rehash in (False, True):
                    if rehash:
                        report["artifacts"]["fills.csv"] = q.sha(files["fills.csv"])
                        files["manifest.json"] = q.encode(report)
                    with zipfile.ZipFile(path, "w") as archive:
                        for name, content in files.items():
                            archive.writestr(name, content)
                    with self.assertRaisesRegex(ValueError, "Replay" if rehash else "Checksum"):
                        verify(path)
                    self.assertEqual(q.RUNS, Path(tmp))
            finally:
                q.RUNS = original
