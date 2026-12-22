"""Inspect sampled SCREEN tracks without bridging cuts or loss of visibility.
CSV columns: f,t,shot,point,x,y[,visible,angle]. Zero based f, seconds t,
angle in degrees. Each track must be in increasing frame order. Outputs are
backward interval samples. Positions keep the input unit. 1=visible, 0=skip.
"""
import csv,math,sys,argparse
from pathlib import Path
cols=['f','t','shot','point','x','y','visible','angle','status','dt','dx','dy','disp','vx','vy','speed','ax','ay','accel','turn_deg_s']
def segments(rows):
    prev={}
    for r in rows:
        f=int(r['f']);t=float(r['t']);key=r['point']
        if f<0 or not math.isfinite(t):raise ValueError('invalid frame or time')
        old=prev.get(key)
        if old and (old['f']>=f or old['t']>=t):raise ValueError('non-increasing time or frame at '+str(f)+' for '+key)
        o={k:r[k] for k in ('shot','point')}
        o.update(f=f,t=t,visible=int(r.get('visible','1')),status='start')
        if o['visible'] not in (0,1):raise ValueError('visible must be 0 or 1')
        if not o['visible']:o.update(status='hidden')
        else:
            o.update(x=float(r['x']),y=float(r['y']))
            if r.get('angle','')!='':o['angle']=float(r['angle'])
            if not all(math.isfinite(o[k]) for k in ('x','y','angle') if k in o):
                raise ValueError('non-finite value at '+str(f))
            if old:
                if old['shot']!=o['shot']:o.update(status='cut')
                elif not old['visible']:o.update(status='recover')
                elif f!=old['f']+1:o.update(status='gap')
                else:
                    dt=t-old['t'];dx=o['x']-old['x'];dy=o['y']-old['y']
                    o.update(status='ok',dt=dt,dx=dx,dy=dy,disp=math.hypot(dx,dy),
                             vx=dx/dt,vy=dy/dt,speed=math.hypot(dx,dy)/dt)
                    if 'angle' in old and 'angle' in o:o['turn_deg_s']=((o['angle']-old['angle']+180)%360-180)/dt
                    if 'vx' in old:
                        h=.5*(old['dt']+dt)
                        ax=(o['vx']-old['vx'])/h;ay=(o['vy']-old['vy'])/h
                        o.update(ax=ax,ay=ay,accel=math.hypot(ax,ay))
        prev[key]=o
        yield o
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('input',type=Path);p.add_argument('output',type=Path)
    a=p.parse_args()
    if a.input.resolve()==a.output.resolve():p.error('choose a separate output')
    with a.input.open(encoding='utf-8-sig',newline='') as h:
        rows=list(segments(csv.DictReader(h)))
    a.output.parent.mkdir(exist_ok=True,parents=True)
    with a.output.open('w',encoding='utf8',newline='') as h:
        w=csv.DictWriter(h,cols);w.writeheader();w.writerows(rows)
    disp=[r['disp'] for r in rows if 'disp' in r]
    print(len(rows),'samples /',len(disp),'continuous intervals / largest step',round(max(disp),5) if disp else 'N/A')
if __name__=='__main__':main()
