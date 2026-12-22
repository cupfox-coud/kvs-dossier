"""Read actual display order. A high 'return' ranks one-frame excursions, not cuts or intent."""
from argparse import ArgumentParser
from pathlib import Path
import sys

if __name__ == "__main__" and str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
from pv_events import event_list,save_meta
import csv
from collections import deque
from fractions import Fraction
import math
import numpy as np
import av

def frames(path,width=320):
    with av.open(str(path)) as c:
        s=c.streams.video[0]
        s.thread_type='AUTO';s.thread_count=5
        last=None
        for i,im in enumerate(c.decode(s)):
            if im.pts is None or im.is_corrupt:raise ValueError(f'unverified frame {i}')
            t=im.pts*im.time_base
            issue='non_increasing' if last is not None and t<=last else 'ok'
            if issue!='ok':print(f'Warning: {issue} PTS at F{i}. Inspect both neighbours, split motion here.')
            arr=im.reformat(width,max(1,round(im.height*width/im.width)),'rgb24',interpolation='AREA').to_ndarray()
            yield i,t,im,arr,issue
            last=t

def scan(path,out,width=320,at=(),radius=1):
    out.mkdir(exist_ok=True,parents=True)
    selection={j for i in at for j in range(i-radius,i+radius+1)}
    def delta(a,b):return np.mean(np.abs(a-b),dtype=np.float64)
    buf=deque(maxlen=3)
    rows=[];z=None
    for i,t,im,x,issue in frames(path,width):
        if issue!='ok':buf.clear()
        if i in selection:im.to_image().save(out/f'F{i:06d}.png')
        rgb=x.astype(np.int16)
        g=(x[...,0]*.299+x[...,1]*.587+x[...,2]*.114).astype(np.int16)
        diff=delta(rgb,buf[-1]) if buf else 0.
        buf.append(rgb)
        if len(buf)==3:
            across=delta(buf[0],buf[2])
            # If one exposure is very different from both of its neighbours,
            # and the neighbours look alike, inspect the centre at source size.
            prev=rows[-1]
            prev[8]=round(across,5)
            prev[9]=round(max(0.,min(prev[4],diff)-across),5)
        rows.append([i,im.pts,str(im.time_base),round(float(t),9),round(diff,5),round(float(g.mean()),4),round(float((g>232).mean()),6),round(float((g<17).mean()),6),'','',issue])
        z=t
    if z is None:raise ValueError('no video')
    # Include both a local return and a large double change on the cue list.
    # The second value survives a wipe into a genuinely different frame.
    for i,r in enumerate(rows):
        double='' if r[8]=='' else min(r[4],rows[i+1][4])
        r.extend([double,int(i in at)])
    save_meta(out/'frames.csv',dict(file=path.name,analysis_width=width,requested=sorted(at),radius=radius,
        missing_requested=[i for i in sorted(at) if i>=len(rows)],saved=[j for j in sorted(selection) if 0<=j<len(rows)]))
    with (out/'frames.csv').open('w',encoding='utf8',newline='') as h:
        w=csv.writer(h)
        w.writerow(['frame','pts','time_base','time_s','mad_before_rgb','luma601','bright_frac','dark_frac','mad_skip_center','return_score','status','two_sided_mad','requested'])
        w.writerows(rows)
    print(path.name,len(rows),'frames. Last PTS',float(z),'seconds. Top centres:',[(r[0],r[9]) for r in sorted([r for r in rows[1:-1] if r[9]!=''],key=lambda x:-x[9])[:8]],flush=True)
    print('High two-sided differences at requested frames:',sorted([(r[0],r[11]) for r in rows if r[12] and r[11]!=''],key=lambda x:-x[1])[:12])
    return rows
if __name__=='__main__':
    p=ArgumentParser(description=__doc__)
    p.add_argument('movie',type=Path);p.add_argument('out',type=Path)
    p.add_argument('--width',type=int,default=320)
    p.add_argument('--events',type=Path,help='CSV rows with f,kind. Export check and exclude centres.')
    p.add_argument('--at',type=int,nargs='*',default=[])
    p.add_argument('--radius',type=int,default=1)
    a=p.parse_args()
    if a.width<8 or a.radius<0 or any(x<0 for x in a.at):p.error('width >= 8, nonnegative indices and radius')
    ev=event_list(a.events)
    scan(a.movie,a.out,a.width,sorted(set(a.at)|ev['check']|ev['exclude']),a.radius)
