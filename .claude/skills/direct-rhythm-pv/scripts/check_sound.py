"""Extract stereo audio from a clip with FFmpeg or measure relative alignment to the chosen excerpt.
Positive lag means the delivery sound is late. A high correlation does not verify the video timing.
"""
import argparse,math,json,subprocess,shutil
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal
RATE=48000

def decode(path,seconds=300.):
    exe=shutil.which('ffmpeg')
    if not exe:
        import imageio_ffmpeg
        exe=imageio_ffmpeg.get_ffmpeg_exe()
    args=[exe,'-hide_banner','-loglevel','error','-xerror','-i',str(path),'-t',str(seconds),'-map','0:a:0','-ac','2','-ar',str(RATE),'-f','f32le','-']
    data=subprocess.run(args,stdout=subprocess.PIPE,check=True)
    x=np.frombuffer(data.stdout,np.float32).reshape(-1,2)
    if not len(x):raise ValueError('No audio samples')
    return x
def check(x,y,at,span=.65,max_lag=.06):
    half=round(RATE*span*.5);pad=round(RATE*max_lag)
    if half<100 or pad<1:raise ValueError('window too small')
    report=[]
    for t in at:
        start=round(RATE*t)-half;end=start+2*half
        row=dict(t=t,status='ok')
        if start-pad<0 or end>len(x) or end+pad>len(y):row['status']='edge'
        else:
            a=x[start:end].astype('f8')
            chan=int(np.argmax(np.std(a,axis=0)))
            a=a[:,chan];a-=a.mean()
            b=y[start-pad:end+pad,chan].astype('f8')
            if a.std()<1.e-5 or b.std()<1.e-5:row['status']='quiet'
            else:
                c=signal.correlate(b,a,mode='valid',method='fft')
                size=len(a)
                def window_sum(v):
                    v=np.r_[0.,v.cumsum()]
                    return v[size:]-v[:-size]
                energy=np.maximum(window_sum(b*b)-window_sum(b)**2/size,1.e-18)
                cor=c/np.sqrt(np.sum(a*a)*energy)
                h=int(np.argmax(cor));lag=h-pad
                sidelobes=cor.copy();sidelobes[max(0,h-48):h+49]=-1.
                row.update(channel=chan,lag_samples=lag,lag_ms=round(1000*lag/RATE,4),r=round(float(cor[h]),6),runner_up_r=round(float(sidelobes.max()),6))
                if h in [0,2*pad]:row['status']='edge-peak'
                elif cor[h]<.7 or cor[h]-sidelobes.max()<.012:row['status']='ambiguous'
        report.append(row)
    return report

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('movie',type=Path)
    p.add_argument('--out-wav',type=Path);p.add_argument('--reference',type=Path)
    p.add_argument('--out-json',type=Path);p.add_argument('--at',nargs='+',type=float)
    p.add_argument('--max-lag',type=float,default=.06);p.add_argument('--window',type=float,default=.65)
    p.add_argument('--limit',type=float,default=300.,help='Decode this many seconds maximum, from the beginning.')
    a=p.parse_args()
    if not (a.reference or a.out_wav):p.error('choose --reference or --out-wav')
    if a.limit<=0 or a.max_lag<=0 or a.window<=0:p.error('positive durations required')
    used={x.resolve() for x in [a.movie,a.reference] if x}
    for path in [a.out_wav,a.out_json]:
        if not path:continue
        if path.resolve() in used:p.error('choose separate outputs')
        path.parent.mkdir(exist_ok=True,parents=True);used.add(path.resolve())
    y=decode(a.movie,a.limit)
    if a.out_wav:sf.write(a.out_wav,y,RATE,subtype='FLOAT')
    if a.reference:
        x=decode(a.reference,a.limit)
        length=min(len(x),len(y))/RATE
        at=a.at or np.linspace(.12,.88,5)*length
        result=dict(rate=RATE,reference_n=len(x),clip_n=len(y),checks=check(x,y,at,a.window,a.max_lag))
        s=json.dumps(result,indent=2);print(s)
        if a.out_json:a.out_json.write_text(s,encoding='utf8')
