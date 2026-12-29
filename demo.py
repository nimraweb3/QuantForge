import os
from pathlib import Path
import subprocess
import sys

os.chdir(Path(__file__).resolve().parent)
subprocess.run(["cargo","build","--offline","--release","--locked"],check=True)
subprocess.run([sys.executable,"python/research.py","seed"],check=True)
subprocess.run([sys.executable,"python/server.py",*sys.argv[1:]],check=True)
