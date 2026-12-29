"""Check an exported research run without extracting files or executing archive code."""
import json
import sys
import tempfile
import uuid
import zipfile
from pathlib import Path
import research as q


def verify(path):
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)) or len(names) > 32:
            raise ValueError("Duplicate or excessive archive entries")
        if sum(f.file_size for f in archive.infolist()) > 64 * 1024**2:
            raise ValueError("Archive exceeds alpha run limit")
        manifest = json.loads(archive.read("manifest.json"))
        hashes = manifest["artifacts"]
        if set(names) != set(hashes) | {"manifest.json"}:
            raise ValueError("Unexpected or missing files")
        for name, digest in hashes.items():
            if q.sha(archive.read(name)) != digest:
                raise ValueError("Checksum mismatch for " + name)

    run_id = str(uuid.UUID(manifest["run_id"]))
    # Regenerate core outputs using the local trusted dataset and runner.
    original = q.RUNS
    with tempfile.TemporaryDirectory() as temp:
        try:
            q.RUNS = Path(temp)
            replay = q.execute(manifest["spec"], run_id)
        finally:
            q.RUNS = original
    for key in ("run_id", "model", "schema_version", "dataset", "spec", "spec_hash", "canonical"):
        if manifest[key] != replay[key]:
            raise ValueError("Replay mismatch for " + key)
    for name, digest in replay["artifacts"].items():
        if hashes.get(name) != digest:
            raise ValueError("Replay mismatch for " + name)
    return dict(canonical=replay["canonical"], run_id=run_id,
                same_binary=manifest["engine_sha256"] == replay["engine_sha256"],
                checksum_only=sorted(hashes.keys() - replay["artifacts"].keys()))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python python/verify.py export.zip")
    try:
        print(json.dumps(verify(sys.argv[1]), indent=2))
    except (ValueError, KeyError, TypeError, OSError, zipfile.BadZipFile) as exc:
        sys.exit(f"Verification failed: {exc}")
