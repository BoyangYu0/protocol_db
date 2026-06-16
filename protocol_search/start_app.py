from __future__ import annotations

import argparse
import os
import socket
import subprocess
import sys
import time
from pathlib import Path


ROOT = Path(__file__).resolve().parent
LOG_DIR = ROOT / "data" / "logs"
PID_FILE = ROOT / "data" / "streamlit.pid"
PORT_FILE = ROOT / "data" / "streamlit.port"


def is_running(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    return True


def port_is_open(port: int, host: str = "127.0.0.1") -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.25)
        return sock.connect_ex((host, port)) == 0


def running_port(default: int) -> int:
    if not PORT_FILE.exists():
        return default
    try:
        return int(PORT_FILE.read_text(encoding="utf-8").strip())
    except ValueError:
        return default


def main() -> int:
    parser = argparse.ArgumentParser(description="Start the protocol search Streamlit app detached from the terminal.")
    parser.add_argument("--port", type=int, default=8501)
    parser.add_argument("--address", default="0.0.0.0")
    args = parser.parse_args()

    if PID_FILE.exists():
        try:
            existing_pid = int(PID_FILE.read_text(encoding="utf-8").strip())
        except ValueError:
            existing_pid = 0
        if existing_pid and is_running(existing_pid):
            port = running_port(args.port)
            print(f"App is already running with PID {existing_pid}.")
            print(f"Open http://localhost:{port}")
            return 0

    LOG_DIR.mkdir(parents=True, exist_ok=True)
    log_path = LOG_DIR / "streamlit.log"
    log_file = log_path.open("ab")
    env = os.environ.copy()
    env["PYTHONPATH"] = str(ROOT)

    cmd = [
        sys.executable,
        "-m",
        "streamlit",
        "run",
        str(ROOT / "app.py"),
        "--server.address",
        args.address,
        "--server.port",
        str(args.port),
        "--server.headless",
        "true",
        "--browser.gatherUsageStats",
        "false",
    ]
    proc = subprocess.Popen(
        cmd,
        cwd=ROOT.parent,
        env=env,
        stdout=log_file,
        stderr=subprocess.STDOUT,
        start_new_session=True,
    )
    PID_FILE.parent.mkdir(parents=True, exist_ok=True)
    PID_FILE.write_text(str(proc.pid), encoding="utf-8")
    PORT_FILE.write_text(str(args.port), encoding="utf-8")
    for _ in range(30):
        if port_is_open(args.port):
            break
        if proc.poll() is not None:
            print(f"Streamlit exited early with code {proc.returncode}.")
            print(f"Log: {log_path}")
            return proc.returncode or 1
        time.sleep(0.2)
    print(f"Started protocol search app with PID {proc.pid}.")
    print(f"Open http://localhost:{args.port}")
    print(f"Log: {log_path}")
    print("Use `python protocol_search/stop_app.py` to stop it.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
