"""Reusable 30 Hz rigs. Output is in composition pixels at the requested raster size."""
import argparse,bisect,csv,functools,json,math,sys
from pathlib import Path
from math import cos, sin, radians, pi, sqrt, expm1,exp
ROOT=Path(__file__).resolve().parents[1]
CURVES=json.loads((ROOT/'libraries/curves.json').read_text())
COUNTS={'type':67,'window':49,'dive':88,'title':73,'pull':45,'lake':125}
def run(x,length):
    if length<=0:raise ValueError('positive length required')
    if x<=0:return 0.
    if x>=length:return x-length*.5
    return .5*(x-length*sin(pi*x/length)/pi)
def cubic(u,a,b):
    return 3*u*(1-u)**2*a+3*u*u*(1-u)*b+u**3
@functools.lru_cache(None)
def table(k):
    a,b,c,d=CURVES[k]
    return ([cubic(i/4096,a,c) for i in range(4097)],[cubic(i/4096,b,d) for i in range(4097)])
def bez(k,t):
    if t<=0:return 0.
    if t>=1:return 1.
    xs,ys=table(k);j=bisect.bisect_right(xs,t)
    return ys[j-1]+(ys[j]-ys[j-1])*(t-xs[j-1])/(xs[j]-xs[j-1])
@functools.lru_cache(None)
def easegrid(k):return [bez(k,i/4096) for i in range(4097)]
def e(k,f,a,b):
    t=4096*(f-a)/(b-a)
    if t<=0:return 0.
    if t>=4096:return 1.
    i=int(t);v=easegrid(k)
    return v[i]+(v[i+1]-v[i])*(t-i)
def exact(k,t):
    a,b,c,d=CURVES[k];u=t
    for _ in range(9):
        slope=3*(1-u)**2*a+6*u*(1-u)*(c-a)+3*u*u*(1-c)
        if abs(slope)<1e-10: return bez(k,t)
        u-=(cubic(u,a,c)-t)/slope
    return cubic(u,b,d)
def reach(t):return exact('reach',.85*t)/exact('reach',.85)
def transform(row,x,y):
    a=radians(row['deg']);s=row['scale_pct']/100
    return (row['x']+s*((x-960)*cos(a)-(y-540)*sin(a)),row['y']+s*((x-960)*sin(a)+(y-540)*cos(a)))
def pose(x,y,scale=100.,angle=0.,**aux):
    return dict(x=x,y=y,scale_pct=scale,deg=angle,**aux)
def type_rig(f):
    u=f/67;travel=run(f-12,22)
    t=run(f-27,24)/28
    z=.65*reach(t)+.35*t*t
    row=pose(960+.624*travel+12*z,540-.495*travel-9*z,100+.058*travel+5.6*z,.014*travel-.77*z)
    l=e('lift',f-run(f-26,24),-1,38);v=e('rise',run(f-11,20),0,46)
    ox=637+.51*(630-190*l+230*v-476)
    oy=610-78*l-24*u+23-55*u
    b=e('dolly',f,-1,72);t=radians(-7+3.5*u+7*z)
    dx=(135+59*(1-b)-98*u-245*z)*(1+.11*z);dy=(5+9*u+163*z-23)*(1+.11*z)
    a=radians(-2+9*u-15*z);kx=(166+153*z)*(1+.06*z);ky=-42*z*(1+.06*z)
    pts=[(1298+105*(1-b)-74*u+108*z,297-68*b-182*z),(ox,oy),
         (ox+kx*cos(a)-ky*sin(a),oy+kx*sin(a)+ky*cos(a)),
         (1104+dx*cos(t)-dy*sin(t),850+dx*sin(t)+dy*cos(t))]
    for name,point in zip(['upper','center','stem','lower'],pts):
        row[name+'_x'],row[name+'_y']=transform(row,*point)
    return row
def carry(f):return 690*expm1(-f/6.48)/expm1(-48/6.48)+3.35*f
def lake_width(f):
    u=lambda t:max(0,min(1,t))
    return 2021+618*(1-exact('dolly',u((f+2)/112)))+97*(1-exact('linger',u((f-8)/109)))
def curve(mode,f):
    if mode=='type':return type_rig(f)
    if mode=='window':
        q=carry(f)/850.8;w=3478-422*q
        return pose(1491-850.8*q,556-37*q,100*w/3478,0,width=w,sigma=2.85*exp(-f/6.48),gate_y=347,gate_h=374)
    if mode=='dive':
        t=(f+2-run(f-38,30))/55;d=.955*exact('dolly',t)+.045*t
        u=max(0,(f-61)/27);p=u**3*(.72+.28*reach(u))
        r=62-f;w=1920*(1.027+.79*(1-d)+.349*p)
        return pose(960+.16*r+.98*r/sqrt(1+(r/32)**2),530+.16*(f-57),w/19.2,0,width=w)
    if mode=='title':
        t=f/72;z=exact('dolly',t);d=.93*(z+.75*t*(1-z))+.07*t
        drift=.12*f+.88*run(f-28,24)-18.4;w=3390-1326*d
        return pose(1122+.25*drift,313+1.07*drift,w/33.9,0,width=w)
    if mode=='pull':
        def pull(a):
            t=run(a-15,16)/22
            return t*t*(.64+.36*exact('reach',.78*t)/exact('reach',.78))
        d=exact('dolly',(f+1.35)/48)/exact('dolly',46.35/48)
        r=853-410*d+.46*f+371*pull(f-1.15)
        return pose(1596-230*d-1.9*f+409*pull(f+.65),738-183*d-1.47*f-230*pull(f-.80),r/5,0,radius=r)
    if mode=='lake':
        c=run(f-78,24);w=lake_width(f-c)*(1-.25*c/470)
        return pose(1920,-50+1.07*c,100*w/lake_width(0),0,width=w,left=1920-w)
    raise ValueError(mode)
def samples(mode,frames=None,width=1920):
    frames=COUNTS[mode] if frames is None else frames
    if frames<2 or width<=0:raise ValueError('Invalid dimensions')
    prev=None;velocity=None
    for i in range(frames):
        f=(COUNTS[mode]-1)*i/(frames-1);p=curve(mode,f)
        for k in p:
            if k not in ('deg','scale_pct'):p[k]*=width/1920
        x,y=(p['lower_x'],p['lower_y']) if mode=='type' else (p['x'],p['y'])
        v=(x-prev[0],y-prev[1]) if prev is not None else None
        yield dict(frame=i,**p,step=math.hypot(*v) if v else None,accel=math.dist(v,velocity) if velocity and v else None)
        prev=(x,y);velocity=v
def make_jsx(rows,fps,width):
    data=json.dumps([[round(r[k],6) for k in ['x','y','scale_pct','deg']] for r in rows],separators=(',',':'))
    return (ROOT/'templates/rig.jsx.in').read_text().replace('__ROWS__',data).replace('__FPS__',str(fps)).replace('__WIDTH__',str(width))
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('mode',choices=COUNTS)
    ap.add_argument('--frames',type=int)
    ap.add_argument('--width',type=int,default=1920)
    ap.add_argument('--fps',type=float,default=30)
    ap.add_argument('--csv',type=Path)
    ap.add_argument('--jsx',type=Path)
    args=ap.parse_args()
    if not 1<=args.fps<=99 or not 320<=args.width<=16384 or not 2<=(args.frames or COUNTS[args.mode])<=20000:ap.error('Invalid clock or raster size')
    rows=list(samples(args.mode,args.frames,args.width))
    if args.csv:
        with args.csv.open('x',newline='',encoding='utf-8') as stream:
            w=csv.DictWriter(stream,fieldnames=rows[0].keys());w.writeheader()
            for r in rows:w.writerow({k:round(v,7)if isinstance(v,float) else v for k,v in r.items()})
    if args.jsx:args.jsx.write_text(make_jsx(rows,args.fps,args.width)) if not args.jsx.exists() else sys.exit('JSX file exists')
    print(json.dumps(dict(rig=args.mode,frames=len(rows),min_step=min(r['step']for r in rows[1:]),max_step=max(r['step']for r in rows[1:]),max_accel=max((r['accel']for r in rows[2:]),default=0)),indent=2))
