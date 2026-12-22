"""Track one distinctive, mostly translating patch over a short, uncut shot.
Use actual coded RGB pixels. The fixed search region and template are L T R B,
zero based and half-open. Inspect matches: confidence is not identification.
"""
import argparse,csv
import av,cv2,numpy as np
from pathlib import Path
import sys

if __name__ == "__main__" and str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
from pv_events import save_meta,sidecar

def inspect(path,out,ref,start,end,box,search,threshold=.8,margin=.05):
    path=Path(path);out=Path(out)
    if path.resolve() in (out.resolve(),sidecar(out).resolve()) or out.suffix.lower()!='.csv':
        raise ValueError('Choose a separate CSV file.')
    if not 0<=start<=ref<=end or not 0<threshold<=1 or not 0<=margin<=1:
        raise ValueError('Check start, tracking frame, end, correlation threshold and peak margin.')
    x,y,r,b=box;l,t,u,v=search
    if not (0<=l<=x<r<=u and 0<=t<=y<b<=v and r-x>=5 and b-y>=5):
        raise ValueError('Template must be >=5x5 and inside search.')
    w,h=r-x,b-y
    if (v-t-h+1)*(u-l-w+1)<2:raise ValueError('Allow room for motion in the search area.')
    cv2.setNumThreads(1)
    def decode(lo,hi):
        with av.open(str(path)) as a:
            s=a.streams.video[0];s.thread_type='AUTO';s.thread_count=4
            for j,f in enumerate(a.decode(s)):
                if j<lo:continue
                if j>hi:break
                if u>f.width or v>f.height or f.time is None:raise ValueError('Outside frame or missing PTS.')
                yield j,f.pts,f.time,str(f.time_base),f.width,f.height,f.to_ndarray(format='rgb24')[t:v,l:u].copy()
    refdata=list(decode(ref,ref))
    if not refdata:raise ValueError('Tracking frame absent.')
    tpl=refdata[0][-1][y-t:b-t,x-l:r-l].copy()
    if np.std(tpl,axis=(0,1)).max()<1:raise ValueError('Choose a patch with contrast.')
    rows=[];prev=None;last=None
    for j,pts,time,tb,width,height,roi in decode(start,end):
        if last is not None and time<=last:raise ValueError('PTS missing or repeated at '+str(j))
        if (width,height)!=refdata[0][4:6]:raise ValueError('Frame size changed.')
        last=time
        scores=cv2.matchTemplate(roi,tpl,cv2.TM_CCOEFF_NORMED)
        _,best,_,(i,k)=cv2.minMaxLoc(scores)
        # Suppress the same neighbourhood, then look for a competing feature.
        scores[max(0,k-h//2):k+h//2+1,max(0,i-w//2):i+w//2+1]=-2.
        alt=float(np.max(scores))
        cx=l+i+w/2;cy=t+k+h/2
        status='ok'
        if best<threshold:status='weak'
        elif alt>=-1 and best-alt<margin:status='ambiguous'
        elif (scores.shape[1]>1 and i in (0,scores.shape[1]-1)) or (scores.shape[0]>1 and k in (0,scores.shape[0]-1)):
            status='boundary'
        dx=dy=speed=''
        if status=='ok':
            if prev is not None:
                dx=cx-prev[0];dy=cy-prev[1];speed=np.hypot(dx,dy)/(time-prev[2])
            prev=(cx,cy,time)
        else:prev=None
        rows.append([j,pts,tb,time,status,cx,cy,best,alt if alt>=-1 else '',dx,dy,speed])
    if len(rows)!=end-start+1:raise ValueError('Incomplete range.')
    out.parent.mkdir(parents=True,exist_ok=True)
    with out.open('w',encoding='utf8',newline='') as f:
        wr=csv.writer(f)
        wr.writerow('f pts time_base time_s status candidate_x candidate_y corr alt_corr dx dy speed_px_s'.split())
        wr.writerows(rows)
    save_meta(out,dict(source=path.name,method='RGB-CCOEFF-NORMED-v1',width=width,height=height,reference=ref,start=start,end=end,box=box,search=search,threshold=threshold,margin=margin))
    print('usable',sum(row[4]=='ok' for row in rows),'of',len(rows),'pts, movement in source pixels')
    return rows

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('path');p.add_argument('out')
    for k in ('ref','start','end'):p.add_argument('--'+k,type=int,required=True)
    for k in ('box','search'):p.add_argument('--'+k,type=int,nargs=4,required=True,metavar=('L','T','R','B'))
    p.add_argument('--threshold',type=float,default=.8);p.add_argument('--margin',type=float,default=.05)
    try:inspect(**vars(p.parse_args()))
    except ValueError as e:p.error(str(e))
