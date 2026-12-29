@echo off
setlocal
cd /d "%~dp0" || exit /b 1
python demo.py --open
if errorlevel 1 (
  echo Check Python, Cargo and the local server output above.
  pause
  exit /b 1
)
