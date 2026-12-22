"""Measure onset candidates on a local track. Do not force a grid through a stop or tempo change."""
from pathlib import Path
import csv, math, json, argparse
import numpy as np
import soundfile as sf
from scipy import signal
from scipy.ndimage import gaussian_filter1d

def extract(path,start=0.,length=None):
    # Read one cue; times in this module are seconds relative to its first sample.
    with sf.SoundFile(str(path)) as f:
        sr=f.samplerate
        if start<0 or start*f.samplerate>=len(f):raise ValueError('start outside sound file')
        f.seek(round(start*sr))
        s=f.read(-1 if length is None else round(length*sr),dtype='float32',always_2d=True)
    if not len(s) or sr<8000:raise ValueError('expected nonempty audio, >=8 kHz')
    hop=max(1,round(sr/300));n=2**round(math.log2(.0464*sr));lag=max(1,round(.010*sr/hop))
    pad=np.pad(s,((n//2,n//2),(0,0)),mode='constant')
    # Magnitude is combined only after the FFT to tolerate out-of-phase channels.
    w=np.hanning(n).astype('f')
    freqs=np.fft.rfftfreq(n,1/sr)
    bands=np.stack([(freqs>=a)&(freqs<b) for a,b in [(30,165),(165,2000),(2000,min(sr/2,17000))]],axis=1).astype('f')
    starts=np.arange(0,len(s),hop)
    values=[];hold=None
    for i in range(0,len(starts),400):
        u=starts[i:i+400]
        buf=pad[u[:,None]+np.arange(n)]
        mag=np.sqrt(np.mean(np.abs(np.fft.rfft(buf*w[None,:,None],axis=1))**2,axis=2))
        logged=np.log1p(1.4*mag)
        if hold is None:hold=logged[0:1].repeat(lag,axis=0)
        prev=np.concatenate((hold,logged),axis=0)
        delta=np.maximum(0,logged-prev[:-lag])
        hold=prev[-lag:].copy()
        rms=np.sqrt((buf*buf).mean(axis=(1,2)))
        values.append(np.column_stack((delta.sum(axis=1),delta@bands,rms)))
    return starts/sr,np.concatenate(values),sr,len(s)

def tempo(t,x,lo,hi,bpm=(70,275),keep=6):
    """Unthresholded alternatives. Peaks often mean divisions of a pulse."""
    dt=float(t[1]-t[0])
    y=x[(t>=lo)&(t<hi),0].astype(float)
    if len(y)<1/dt or np.max(y)<1e-6:return []
    z=gaussian_filter1d(y,.004/dt)-gaussian_filter1d(y,.075/dt)
    r=signal.correlate(z,z,mode='full',method='fft')[len(y)-1:]
    if r[0]<1e-8:return []
    r/=float(r[0])
    peaks=signal.find_peaks(r,distance=max(1,.02/dt))[0]
    out=[]
    for j in peaks:
        if j<2 or j>len(z)/2 or r[j]<=0:continue
        shift=.5*(r[j-1]-r[j+1])/(r[j-1]+r[j+1]-2*r[j]+1.e-18)
        per=dt*(j+shift)
        if bpm[0]<=60/per<=bpm[1]:out.append((round(60/per,3),round(per,6),round(float(r[j]),4)))
    return sorted(out,key=lambda v:-v[2])[:keep]

def onsets(t,x,distance=.040):
    y=x[:,0]
    if len(t)<2:return np.array([],dtype=int)
    peaks=signal.find_peaks(y,distance=max(1,round(distance/(t[1]-t[0]))),prominence=max(1e-6,float(np.percentile(y,90))*.043))[0]
    return peaks

def snap(t,x,guess,window=.022):
    i=np.flatnonzero(np.abs(t-guess)<=window)
    if not len(i):raise ValueError('cue outside audio')
    j=int(i[np.argmax(x[i,0])])
    return j, float(t[j]), float(x[j,0])

def phase(t,x,lo,hi,approximate_bpm):
    """Search for a phase that hits large transients locally; refine against nearby peaks."""
    dt=t[1]-t[0]
    period=60/approximate_bpm;tt=t[(t>=lo)&(t<hi)]
    if len(tt)<4 or tt[-1]-tt[0]<2*period:return None
    f=gaussian_filter1d(x[:,0],.006/dt)
    islands=np.arange(0,period,dt*.5)
    starts=lo+islands[:,None]+np.arange(int((hi-lo)/period))*period
    m=np.interp(starts.flatten(),t,f).reshape(starts.shape)
    best=starts[np.argmax(np.mean(m,axis=1)),0]
    cand=np.arange(best,hi,period)
    picks=np.array([snap(t,x,tm,min(period*.09,.022))[1] for tm in cand])
    good=(np.abs(picks-cand)<.016)
    if good.sum()<3:return None
    slope,offset=np.polyfit(np.arange(len(picks))[good],picks[good],1)
    fit=offset+slope*np.arange(len(picks))
    return dict(tempo_bpm=round(float(60/slope),4),period_s=float(slope),phase_s=float(offset),
                checks=int(len(picks)),within_10ms=int((np.abs(picks-fit)<=.010).sum()),
                median_abs_ms=float(np.median(abs(picks-fit))*1000))

def save(path,rows):
    with path.open('w',encoding='utf8',newline='') as h:csv.writer(h).writerows(rows)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('audio',type=Path);p.add_argument('out',type=Path)
    p.add_argument('--fps',type=float,required=True);p.add_argument('--start',type=float,default=0.)
    p.add_argument('--length',type=float);p.add_argument('--window',nargs=2,type=float,action='append',help='Cue-local start and end, in seconds. Repeatable.')
    a=p.parse_args()
    if a.fps<=0 or (a.length is not None and a.length<=0):p.error('positive fps and cue length required')
    a.out.mkdir(parents=True,exist_ok=True)
    t,x,sr,total=extract(a.audio,a.start,a.length)
    if len(t)<2:p.error('not enough audio')
    report={'rate':sr,'samples':total,'duration_s':total/sr,'start_sample':round(a.start*sr),'fps':a.fps,'hop_s':t[1]-t[0],'windows':[]}
    for lo,hi in (a.window or [(0,total/sr)]):
        if not 0<=lo<hi<=total/sr+1e-6:p.error('windows must lie inside the selected cue')
        alts=tempo(t,x,lo,hi)
        report['windows'].append({'range_s':[lo,hi],'candidates_bpm_period_acf':alts,'strongest_grid_fit':phase(t,x,lo,hi,alts[0][0]) if alts and alts[0][2]>.16 else None})
    idx=onsets(t,x)
    rows=[['local_s','frame_nearest','frame_minus_onset_ms','flux','low','middle','high','rms']]
    for i in idx:
        f=round(t[i]*a.fps)
        rows.append([round(t[i],8),f,round((f/a.fps-t[i])*1000,4),*x[i].round(6)])
    save(a.out/'onsets.csv',rows)
    np.savetxt(a.out/'spectrum.csv',np.column_stack((t,x)),fmt='%.8f',delimiter=',',header='local_s,flux,low,middle,high,rms',comments='')
    (a.out/'pulse.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    for s in report['windows']:print(s['range_s'],s['candidates_bpm_period_acf'][:3],s['strongest_grid_fit'])
if __name__=='__main__':main()
