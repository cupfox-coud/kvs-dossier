"""Signed two-factor check on aligned, opaque, 8-bit RGB PNG frames.

Order: both, A only, B only, neither. A and B can be a label and a material
pass. The second difference is measured in RGB code units, not linear light.
It includes clipping, alpha, quantization, stochastic noise and any bad alignment.
Supply --repeat with four unchanged renders to estimate an empirical floor.
Needs NumPy and Pillow. Does not identify software, layers, attention or taste.
"""
from pathlib import Path
import argparse, hashlib, json
import numpy as np
from PIL import Image
import sys
# Running as a script with Python -I drops the script directory from sys.path.
if __name__ == '__main__' and str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0,str(Path(__file__).resolve().parent))
from plate_diff import load


def four(states, box=None):
    if len(states) != 4:
        raise ValueError("Provide 11 10 01 00 in that order")
    if any(x.dtype != np.uint8 or x.shape != states[0].shape or
           x.ndim != 3 or x.shape[2] != 3 for x in states):
        raise ValueError("Use four opaque RGB images with identical dimensions")
    h,w = states[0].shape[:2]
    l,t,r,b = box if box is not None else [0,0,w,h]
    if not (0 <= l < r <= w and 0 <= t < b <= h):
        raise ValueError("Box is half-open and must fit inside the image")
    ab, a, b_only, base = [np.asarray(x[t:b,l:r],np.int16) for x in states]
    # Signed arithmetic BEFORE absolute values, maxima or binarization.
    deltas = {"A_with_B":ab-b_only, "A_without_B":a-base,
              "B_with_A":ab-a, "B_without_A":b_only-base,
              "both_vs_neither":ab-base, "interaction":(ab-b_only)-(a-base)}
    return {k:np.abs(v).max(axis=2) for k,v in deltas.items()}


def brief(z, thresholds):
    return {"peak":int(z.max()), "mean_max":round(float(z.mean()),6),
            "counts_ge":{str(t):int(np.count_nonzero(z>=t)) for t in thresholds},
            "pct_ge":{str(t):round(float(np.mean(z>=t)*100),6)for t in thresholds}}


def compare(frames, thresholds=(1,9,25), box=None, repeat=None):
    if not thresholds or not all(isinstance(n,int) and 1<=n<=510 for n in thresholds):
        raise ValueError("Thresholds are integer code levels from 1 to 510")
    ds = four(frames,box)
    ii = ds["interaction"]
    result = {"frame_wh":[frames[0].shape[1],frames[0].shape[0]],
              "roi_LTRB":list(box) if box is not None else None,
              "included":ii.size, "units":"RGB code, maximum absolute channel",
              "comparison":">=", "states":["11","10","01","00"],
              "measurements":{k:brief(v,thresholds) for k,v in ds.items()}}
    if repeat is not None:
        if not repeat or repeat[0].shape != frames[0].shape:
            raise ValueError("Control and experiment sizes differ")
        zr = four(repeat,box)["interaction"]
        result["same_setting_interaction"] = brief(zr,thresholds)
        result["above_control_peak"] = int(np.count_nonzero(ii>zr.max()))
    return result,ii


def digest(path):
    with path.open('rb') as f:
        h = hashlib.sha256()
        for block in iter(lambda:f.read(1<<20),b""):
            h.update(block)
        return h.hexdigest()


def read8(path):
    with path.open("rb") as f:
        head = f.read(26)
    if len(head)!=26 or head[:8]!=b'\x89PNG\r\n\x1a\n' or head[24]!=8:
        raise ValueError("Use 8-bit PNG images, not compressed video or high-depth input")
    return load(path)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ("both","only_a","only_b","neither"):
        p.add_argument(arg,type=Path)
    p.add_argument('--repeat',nargs=4,type=Path,metavar="FIXED")
    p.add_argument('--box',nargs=4,type=int,metavar=('L','T','R','B'))
    p.add_argument('--thresholds',nargs='+',type=int,default=[1,9,25])
    p.add_argument('--json',type=Path)
    p.add_argument('--map',type=Path,help='16-bit grayscale PNG, raw unsigned interaction 0..510, cropped to box')
    a=p.parse_args()
    files=[a.both,a.only_a,a.only_b,a.neither]
    outs=[q.resolve() for q in (a.json,a.map) if q]
    if len(set(outs))!=len(outs) or set(outs)&{q.resolve()for q in files+(a.repeat or [])}:
        p.error('Outputs must be distinct from all inputs and each other')
    if a.map and a.map.suffix.lower()!='.png':
        p.error('Map requires a PNG filename')
    if a.json and a.json.suffix.lower()!='.json':
        p.error('JSON requires a .json filename')
    try:
        stable=[read8(q) for q in a.repeat] if a.repeat else None
        res,m=compare([read8(q) for q in files],a.thresholds,a.box,stable)
        res["sha256"]=[digest(q) for q in files]
        if a.repeat:res['control_sha256']=[digest(q)for q in a.repeat]
        s=json.dumps(res,indent=2,allow_nan=False)
        for path in outs:path.parent.mkdir(parents=True,exist_ok=True)
        if a.json:a.json.write_text(s+'\n',encoding='utf8')
        if a.map:Image.fromarray(m.astype('uint16')).save(a.map)
        print(s)
    except (OSError,ValueError) as e:
        p.error(str(e))
if __name__=='__main__':main()
