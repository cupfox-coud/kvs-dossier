"""Compare a REGION of encoded frames at a fixed resolution, using local image features.
Not a camera solver. Exclude cuts, overlays, pulses and low-texture frames.
The output marks the SECOND frame of each adjacent interval. PTS offsets retained.
"""
import argparse,csv
from pathlib import Path
import sys

if __name__ == "__main__" and str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
from pv_events import event_list,save_meta
import av,cv2,numpy as np
def flow(a,b,box=(.08,.16,.92,.85),max_points=220):
    h,w=a.shape
    l,t,r,d=box
    mask=np.zeros_like(a)
    mask[int(h*t):int(d*h),int(w*l):int(w*r)]=255
    p=cv2.goodFeaturesToTrack(a,max_points,.009,6,mask=mask,blockSize=4)
    if p is None or len(p)<10:return 0,0,()
    opt=dict(winSize=(17,17),maxLevel=3,criteria=(3,18,.035),minEigThreshold=.00025)
    q,st,err=cv2.calcOpticalFlowPyrLK(a,b,p,None,**opt)
    z,v,e=cv2.calcOpticalFlowPyrLK(b,a,q,None,**opt)
    good=(st[:,0]*v[:,0]>0)&(np.linalg.norm(z-p,axis=2).ravel()<.85)&(err[:,0]<29)
    good&=(q[:,0,0]>0)&(q[:,0,0]<w)&(q[:,0,1]>0)&(q[:,0,1]<h)
    delta=q[good,0]-p[good,0]
    if len(delta)<10 or len(delta)<.22*len(p):return len(p),len(delta),()
    return len(p),len(delta),np.percentile(np.linalg.norm(delta,axis=1),[50,75,90])
def inspect(path,output,width=480,scale_to=1920,box=(.08,.16,.92,.85),cuts=set(),lo=0,hi=None):
    if Path(path).resolve()==Path(output).resolve():raise ValueError('choose a separate output')
    cv2.setNumThreads(1)
    Path(output).parent.mkdir(parents=True,exist_ok=True)
    with av.open(str(path)) as a,Path(output).open('w',encoding='utf8',newline='') as h:
        s=a.streams.video[0];s.thread_count=5;s.thread_type='AUTO'
        height=round(width*s.height/s.width)
        wr=csv.writer(h);wr.writerow(['end_f','end_t','status','total','valid','p50','p75','p90','p75_per_s'])
        old=prev=None;count=ok=0
        for i,f in enumerate(a.decode(s)):
            if i<lo:continue
            if hi is not None and i>hi:break
            if f.time is None or (prev is not None and f.time<=prev):raise ValueError('PTS missing or repeated at '+str(i))
            mono=f.reformat(width,height,'gray',interpolation='AREA').to_ndarray()
            if old is None or i in cuts:
                out=['start' if old is None else 'cut',0,0,'','','','']
            else:
                n,m,vs=flow(old,mono,box)
                if len(vs):
                    ds=vs*scale_to/width
                    out=['ok',n,m,*ds,ds[1]/(f.time-prev)];ok+=1
                else:out=['unreliable',n,m,'','','','']
            wr.writerow([i,f.time,*out]);count+=1
            old=mono;prev=f.time
        if not count:raise ValueError('no frames in requested range')
        save_meta(output,dict(source=Path(path).name,method='LK-220-v1',analysis_w=width,analysis_h=height,scale_to=scale_to,roi=list(box),cuts=sorted(cuts),first=lo,last=i if hi is None else min(i,hi),samples=count))
        print(path,count,'frames,',ok,'intervals with trackable features, output width unit',scale_to)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('path');p.add_argument('output');p.add_argument('--width',type=int,default=480)
    p.add_argument('--scale-to',type=float,default=1920.)
    p.add_argument('--roi',type=float,nargs=4,default=(.08,.16,.92,.85),metavar=('L','T','R','B'))
    p.add_argument('--events',type=Path,help='CSV: f,kind. Read cut rows.')
    p.add_argument('--cuts',type=int,nargs='*',default=[])
    p.add_argument('--start',type=int,default=0);p.add_argument('--end',type=int)
    a=p.parse_args()
    l,t,r,b=a.roi
    if not 0<=l<r<=1 or not 0<=t<b<=1 or a.width<64 or a.scale_to<=0 or a.start<0:p.error('invalid region or dimensions')
    inspect(a.path,a.output,a.width,a.scale_to,a.roi,set(a.cuts)|event_list(a.events)['cut'],a.start,a.end)
