#!/usr/bin/env python3
"""Regenerate requirements.txt from the active Python environment.

Run from repo root using the same interpreter that runs Aqua successfully:
  python scripts/freeze_requirements.py

Writes portable == pins (no conda file:// URLs) for the Aqua + showroom-scripts
dependency tree declared in requirements.in.
"""

from __future__ import annotations

import re
import subprocess
import sys
from datetime import date
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOP = (
    "fastapi,uvicorn[standard],slowapi,python-dotenv,pydantic,openai,voyageai,"
    "pymongo,langchain,langchain-core,langchain-openai,langchain-voyageai,"
    "langchain-mongodb,requests,gradio"
)


def resolve_version(name: str) -> str | None:
    candidates = [name, name.replace("-", "_")]
    seen: set[str] = set()
    for cand in candidates:
        if cand in seen:
            continue
        seen.add(cand)
        try:
            return version(cand)
        except PackageNotFoundError:
            pass
    return None


def collect_package_names(tree_output: str) -> set[str]:
    names: set[str] = set()
    for line in tree_output.splitlines():
        if line.startswith("<frozen") or line.startswith("(resolved"):
            continue
        stripped = line.lstrip()
        match = re.match(r"^([A-Za-z0-9_.-]+)", stripped)
        if match:
            names.add(match.group(1).lower().replace("_", "-"))
    return names


def main() -> int:
    tree = subprocess.check_output(
        [sys.executable, "-m", "pipdeptree", "-p", TOP, "-o", "freeze", "-w", "silence"],
        text=True,
    )
    names = collect_package_names(tree)

    pins: list[str] = []
    missing: list[str] = []
    for name in sorted(names):
        ver = resolve_version(name)
        if ver:
            pins.append(f"{name}=={ver}")
        else:
            missing.append(name)

    header = f"""# The Rangoli — frozen Python dependencies (pip lockfile)
# Generated on Windows from the environment that runs Aqua successfully.
# Date: {date.today().isoformat()}
# Python: {sys.version.split()[0]}
# Interpreter: {sys.executable}
#
# Regenerate before Linux migration (from repo root, same env as `python main.py`):
#   python -m pip freeze  # sanity check
#   python scripts/freeze_requirements.py
#
# Install on Linux:
#   python -m venv .venv && source .venv/bin/activate
#   python -m pip install -U pip
#   python -m pip install -r requirements.txt
#
# Loose top-level constraints live in requirements.in

"""

    out_path = ROOT / "requirements.txt"
    out_path.write_text(header + "\n".join(pins) + "\n", encoding="utf-8")
    print(f"Wrote {len(pins)} pins to {out_path}")
    if missing:
        print("Could not resolve:", ", ".join(missing), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
