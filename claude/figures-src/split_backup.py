#!/usr/bin/env python3
"""Rebuild the figure workspace from claude/FIGURES_SRC_BACKUP.txt.
Usage: python3 split_backup.py FIGURES_SRC_BACKUP.txt [target_dir]"""
import sys, pathlib, re
src = pathlib.Path(sys.argv[1]).read_text()
out = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "forge-fig")
parts = re.split(r"^===== FILE: (.+?) =====\n", src, flags=re.M)
for name, body in zip(parts[1::2], parts[2::2]):
    f = out / name
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(body[:-1] if body.endswith("\n") else body)
    print("wrote", f)
