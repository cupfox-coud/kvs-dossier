"""Local SDR compositing primitives for a frame renderer. Inputs are numeric BGRA buffers."""
from pathlib import Path
import ctypes as ct,subprocess,tempfile,functools,json
import numpy as np
import cv2 as cv
ROOT=Path(__file__).resolve().parents[1]
LOOKS=json.loads((ROOT/'libraries/looks.json').read_text())
@functools.lru_cache(None)
def native(name):
    if name not in ('print','rime'):raise ValueError(name)
    with tempfile.TemporaryDirectory() as folder:
        lib=Path(folder)/'filter.so'
        subprocess.run(['g++','-std=c++17','-O3','-ffast-math','-fPIC','-shared',str(ROOT/'scripts'/(name+'.cpp')),'-o',str(lib)],check=True)
        engine=ct.CDLL(str(lib))
    p,i,f=ct.c_void_p,ct.c_int,ct.c_float
    if name=='print':
        engine.printfilm.argtypes=[p]*6+[i]*3+[f]*14+[i]
        engine.printfilm.restype=None
    else:
        engine.glass.argtypes=[p,i,i]+[f]*6;engine.glass.restype=None
        engine.letter.argtypes=[p,p]+[i]*6+[f];engine.letter.restype=None
    return engine
@functools.lru_cache(5)
def cube(style):
    if style not in LOOKS:raise ValueError('unknown look')
    lut=np.loadtxt(ROOT/'libraries/looks'/(style+'.cube'),skiprows=4,dtype=np.float32)
    if lut.shape!=(35937,3) or not np.all(np.isfinite(lut)):raise ValueError('invalid table')
    return np.ascontiguousarray(lut*255,dtype=np.float32)
def buffer(a):
    if a.dtype!=np.uint8 or a.ndim!=3 or a.shape[2]!=4 or not 32<=min(a.shape[:2]) or max(a.shape[:2])>16384:raise ValueError('BGRA8, 32..16384 pixels per edge')
    return np.ascontiguousarray(a)
def frost(a,age,box=None,opacity=.98,glyph=False):
    """Use full-frame premultiplied BGRA for a glyph or an opaque plate. Box is cx,cy,width,height in input pixels."""
    a=buffer(a).copy();h,w=a.shape[:2]
    if not 0<=age<=1 or not 0<=opacity<=1:raise ValueError('expected 0..1')
    if age==0:return a
    lib=native('rime');scale=h/1080.
    if glyph:
        if np.any(a[:,:,:3]>a[:,:,3:]):raise ValueError('premultiply the glyph first')
        mask=cv.GaussianBlur(cv.extractChannel(a,3),(0,0),2.3*scale)
        lib.letter(a.ctypes.data,mask.ctypes.data,w,h,w,h,0,0,age)
    else:
        if not np.all(a[:,:,3]==255):raise ValueError('flatten the picture first')
        cx,cy,ww,hh=box or (.5*w,.6463*h,.8271*w,.1593*h)
        if min(ww,hh)<=0:raise ValueError('positive gate required')
        lib.glass(a.ctypes.data,w,h,opacity,cx/scale,cy/scale,ww/scale,hh/scale,age)
    return a
def over(bg,fg):
    """Premultiplied layer over an opaque image."""
    bg=buffer(bg);fg=buffer(fg)
    if fg.shape!=bg.shape or not np.all(bg[:,:,3]==255):raise ValueError('two full-size layers with an opaque background required')
    return np.clip(fg.astype(float)+bg.astype(float)*(1-fg[:,:,3:]/255.),0,255).round().astype('uint8')
def grade(a,style='brine',frame=0,center=None,beat=0.,pulse=.4,dye=1.,finish=1.,iris=.0,scene=None):
    """Texture and tone for a flattened BT.709 plate. Frame counts at 30 Hz."""
    a=buffer(a);h,w=a.shape[:2]
    if not np.all(a[:,:,3]==255) or style not in LOOKS:raise ValueError('flatten first and select a known look')
    if not all(0<=v<=1 for v in (beat,pulse,dye,finish,iris)):raise ValueError('expected normalized controls')
    q=LOOKS[style];d=q['optics']
    shot={'brine':4,'iris':5,'pearl':2,'indigo':3,'dawn':12}[style] if scene is None else int(scene)
    if not 0<=shot<=12 or not 0<=int(frame)<800000:raise ValueError('scene or frame out of range')
    tiny=cv.resize(a,(w//4,h//4),interpolation=cv.INTER_AREA)
    y=cv.cvtColor(tiny,cv.COLOR_BGRA2GRAY)
    v=np.clip((y.astype('float32')-144)*.01125,0,1)**2
    tiny[:,:,:3]=np.minimum(tiny[:,:,:3]*v[:,:,None]*.52,128.).astype('uint8')
    tiny[:,:,3]=y
    sc=max(.3,w/1920)
    near=cv.GaussianBlur(a,(0,0),1.06*sc,borderType=cv.BORDER_REPLICATE)
    wide=cv.GaussianBlur(tiny,(0,0),2.39*sc)
    cloud=cv.resize(tiny,(w//12,h//12),interpolation=cv.INTER_AREA)
    cloud=cv.GaussianBlur(cloud,(0,0),4.46*sc)
    wide=cv.resize(wide,(w,h));cloud=cv.resize(cloud,(w,h))
    lut=cube(style);x,y=center or (w*.5,h*.5)
    out=np.empty_like(a)
    native('print').printfilm(*(arr.ctypes.data for arr in (a,out,near,wide,cloud,lut)),w,h,int(frame),
      x*1920/w,y*1080/h,frame/30,dye,d['chrome']*(1+.84*beat),d['grain']*(1+.15*beat),
      d['halo']*(1+.37*beat),q['paper'],pulse,iris,d['diffusion']*(.64+.81*beat),
      .18+d['focus']*(.11+.90*beat),beat,finish,shot)
    return out
def optical_window(a,f):
    """Keep the rails sharp by blurring only the moving image inside a fixed HD aperture."""
    from motion import carry
    out=buffer(a).copy();h,w=a.shape[:2];sc=w/1920
    if abs(h/w-9/16)>.002 or not 0<=f<=48:raise ValueError('16:9 and local time 0..48 required')
    s=2.85*np.exp(-f/6.48)*sc
    if s<=.18:return out
    patch=out[round(347*sc):round(721*sc)]
    speed=abs(carry(f+.5)-carry(f-.5));length=int(min(125,.245*speed)*sc)//2*2+1
    blur=cv.GaussianBlur(cv.blur(patch,(length,1)),(0,0),s)
    amt=min(.93,.31+.32*s/sc)
    cv.addWeighted(patch,1-amt,blur,amt,0,dst=patch)
    return out
