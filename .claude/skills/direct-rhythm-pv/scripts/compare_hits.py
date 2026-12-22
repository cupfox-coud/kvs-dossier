"""Compare two flow_probe.py series on an identical frame clock.
Report changes of image displacement, not audience perception or camera speed.
The input series must use the same ROI, resolution and target width.
"""
import csv, argparse, math, statistics
from statistics import median
from pathlib import Path
import sys

if __name__ == "__main__" and str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
from pv_events import event_list,validate_pair,save_meta

def read(path):
    with Path(path).open(encoding='utf-8-sig',newline='') as h:
        data={}
        for r in csv.DictReader(h):
            j=int(r['end_f'])
            if j in data:raise ValueError('duplicate frame')
            data[j]=r
        return data

def compare(a,b,marks,radius=2,exclude=()):
    if a.keys()!=b.keys():raise ValueError('Unequal ranges. Align edit and output clock first.')
    if not a:raise ValueError('empty data')
    for j in a:
        if abs(float(a[j]['end_t'])-float(b[j]['end_t']))>.0001:raise ValueError('different PTS at '+str(j))
    skip={x for j in exclude for x in (j,j+1)}
    def good(data,j):
        return j not in skip and data[j]['status']=='ok' and math.isfinite(float(data[j]['p75']))
    result=[]
    for center in marks:
        js=list(range(center-radius,center+radius+1))
        if any(j not in a for j in js):status='edge'
        elif any(a[j]['status']=='cut' or b[j]['status']=='cut' for j in js):status='cut'
        else:status='ok'
        valid=[j for j in js if j in a and good(a,j) and good(b,j)]
        if status=='ok' and len(valid)<radius+1:status='sparse'
        removed=[]
        for j in js:
            if j not in a:reason='edge'
            elif j in skip:reason='effect'
            elif a[j]['status']!='ok' or b[j]['status']!='ok':reason=a[j]['status']+'/'+b[j]['status']
            elif j not in valid:reason='missing'
            else:continue
            removed.append(str(j)+'='+reason)
        row=dict(f=center,status=status,n_shared=len(valid),excluded=' '.join(removed),old='',new='',delta='',peak_old_at='',peak_new_at='')
        if status=='ok':
            for name,data in (('old',a),('new',b)):
                v={j:float(data[j]['p75']) for j in valid}
                row[name]=median(v.values())
                row['peak_'+name+'_at']=max(v,key=v.get)
            row['delta']=row['new']-row['old']
        result.append(row)
    return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('old',type=Path);p.add_argument('new',type=Path);p.add_argument('out',type=Path)
    p.add_argument('--at',type=int,nargs='+',default=[])
    p.add_argument('--events',type=Path,help='CSV rows with f,kind. Uses target and exclude.')
    p.add_argument('--radius',type=int,default=2)
    p.add_argument('--exclude',type=int,nargs='*',default=[],help='Omit BOTH intervals touching each affected frame.')
    a=p.parse_args()
    if a.radius<0 or a.out.resolve() in {a.old.resolve(),a.new.resolve()}:p.error('use a nonnegative radius and a new path')
    ev=event_list(a.events)
    marks=sorted(set(a.at)|ev['target'])
    if not marks:p.error('add --at or target rows in --events')
    exclude=sorted(set(a.exclude)|ev['exclude'])
    meta=validate_pair(a.old,a.new)
    rows=compare(read(a.old),read(a.new),marks,a.radius,exclude)
    a.out.parent.mkdir(parents=True,exist_ok=True)
    with a.out.open('w',encoding='utf8',newline='') as h:
        wr=csv.DictWriter(h,list(rows[0]));wr.writeheader();wr.writerows(rows)
    save_meta(a.out,dict(**meta,old=a.old.name,new=a.new.name,targets=marks,radius=a.radius,excluded_frames=exclude))
    good=[r for r in rows if r['status']=='ok']
    print('Comparable windows:',len(good),'of',len(rows))
    if good:
        print('Bigger:',sum(r['delta']>0 for r in good),'Old median:',round(median(r['old'] for r in good),3),'New median:',round(median(r['new'] for r in good),3))
