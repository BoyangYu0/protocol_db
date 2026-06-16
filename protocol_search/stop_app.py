from __future__ import annotations

import os
import signal
import time
from pathlib import Path


ROOT = Path(__file__).resolve().parent
PID_FILE = ROOT / "data" / "streamlit.pid"
PORT_FILE = ROOT / "data" / "streamlit.port"


def main() -> int:
    if not PID_FILE.exists():
        print("No PID file found; app is not known to be running.")
        return 0
    try:
        pid = int(PID_FILE.read_text(encoding="utf-8").strip())
    except ValueError:
        PID_FILE.unlink(missing_ok=True)
        PORT_FILE.unlink(missing_ok=True)
        print("Invalid PID file removed.")
        return 0

    try:
        os.kill(pid, signal.SIGTERM)
    except ProcessLookupError:
        PID_FILE.unlink(missing_ok=True)
        PORT_FILE.unlink(missing_ok=True)
        print("Process was not running; PID file removed.")
        return 0

    for _ in range(20):
        try:
            os.kill(pid, 0)
        except ProcessLookupError:
            PID_FILE.unlink(missing_ok=True)
            PORT_FILE.unlink(missing_ok=True)
            print(f"Stopped app process {pid}.")
            return 0
        time.sleep(0.1)

    print(f"Sent SIGTERM to app process {pid}.")
    PID_FILE.unlink(missing_ok=True)
    PORT_FILE.unlink(missing_ok=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
