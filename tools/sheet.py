#!/usr/bin/env python3
"""sheet.py : quick unlabeled contact sheet of a folder of frames.  sheet.py <dir> [cols=5] [cell=512]"""
import glob, sys
from PIL import Image
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
d = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 5; cell = int(sys.argv[3]) if len(sys.argv) > 3 else 512
fs = sorted(glob.glob(d + "/f*.jpg")); ch = cell * 9 // 16
im = Image.new("RGB", (cols * cell, ((len(fs) + cols - 1) // cols) * ch))
for i, f in enumerate(fs):
    im.paste(Image.open(f).resize((cell, ch)), ((i % cols) * cell, (i // cols) * ch))
im.save(d + "/sheet.jpg", quality=88); print(d + "/sheet.jpg", len(fs))
