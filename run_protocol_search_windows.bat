@echo off
setlocal
cd /d "%~dp0"

set PORT=%1
if "%PORT%"=="" set PORT=8501
set URL=http://localhost:%PORT%

echo.
echo PhD Protocol Search
echo ===================
echo App URL: %URL%
echo.

set PYTHON_CMD=
where python >nul 2>nul
if errorlevel 1 (
  where py >nul 2>nul
  if errorlevel 1 (
    echo Python 3.9+ is required. Install it from https://www.python.org/downloads/windows/
    echo.
    pause
    exit /b 1
  ) else (
    set PYTHON_CMD=py -3
  )
) else (
  set PYTHON_CMD=python
)

%PYTHON_CMD% -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 9) else 1)" >nul 2>nul
if errorlevel 1 (
  echo Python 3.9+ is required.
  echo.
  pause
  exit /b 1
)

set VENV_DIR=.venv_protocol_search
set VENV_PY=%VENV_DIR%\Scripts\python.exe
if not exist "%VENV_PY%" (
  echo Creating local virtual environment in %VENV_DIR%
  %PYTHON_CMD% -m venv "%VENV_DIR%"
  if errorlevel 1 (
    echo Could not create a local virtual environment.
    echo Make sure Python was installed with the venv module.
    echo.
    pause
    exit /b 1
  )
)

set PYTHONPATH=protocol_search;%PYTHONPATH%

"%VENV_PY%" -m pip install -r protocol_search\requirements.txt
if errorlevel 1 (
  echo.
  echo Warning: dependency installation returned an error.
  echo Continuing anyway in case dependencies are already installed.
)
"%VENV_PY%" -m protocol_search.index_sqlite
if errorlevel 1 (
  echo.
  echo Warning: index rebuild returned an error.
  echo Continuing anyway in case an existing index is available.
)
"%VENV_PY%" protocol_search\start_app.py --port %PORT%
set START_EXIT=%ERRORLEVEL%

echo.
if not "%START_EXIT%"=="0" (
  echo The app launcher returned code %START_EXIT%.
  echo If the app was already running, this is usually harmless.
)
echo App URL: %URL%
echo Opening %URL%
start "" "%URL%"
"%VENV_PY%" -m webbrowser "%URL%" >nul 2>nul
echo.
echo The app is running in the background.
echo To stop it, run stop_protocol_search_windows.bat
echo App URL: %URL%
echo.
pause

endlocal
exit /b 0
