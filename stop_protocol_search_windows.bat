@echo off
setlocal
cd /d "%~dp0"
set VENV_PY=.venv_protocol_search\Scripts\python.exe
if exist "%VENV_PY%" (
  "%VENV_PY%" protocol_search\stop_app.py
) else (
  where python >nul 2>nul
  if errorlevel 1 (
    py -3 protocol_search\stop_app.py
  ) else (
    python protocol_search\stop_app.py
  )
)
endlocal
