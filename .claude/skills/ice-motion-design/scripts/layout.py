"""Draw a projected ring group on a background plane. Reuse the foreground matte for all occlusion."""
from math import cos,pi
import numpy as np
import cv2 as cv
from motion import e
from texture import buffer,over
def rings(h,w,f,center=None,radii=None,angle=None,opacity=.78,count=9):
    if not (2<=count<=32 and 0<=opacity<=1 and 0<=f<=87):raise ValueError('Expected 2..32 rings, normalized opacity and 0..87 local frames')
    center=center or (.508*w,.78*h);radii=radii or (602*w/1920,85*h/1080)
    cx,cy=center;rx,ry=radii
    if min(rx,ry)<=0:raise ValueError('positive radii required')
    angle=(-6+9*f/88) if angle is None else angle
    spin=f*.2;fade=e('lift',f,0,45)*opacity
    mat=np.zeros((h,w),dtype=np.uint8)
    for j in range(count):
        v=e('rotate',f,1.18*j,1.18*j+18)
        if v<=.002:continue
        p=j/(count-1);y=cy+.18*ry*cos(3*p+spin*.017)
        # Fixed-point drawing keeps subpixel centers at slow speed.
        start=spin+13*j
        cv.ellipse(mat,(round(cx*16),round(y*16)),(round(16*rx*(.48+.5*p)),round(16*ry*(.42+.49*p))),
                   angle,start,start+359*v,round(255*fade*(1-.42*p)),max(1,round(1.51*w/1920)),cv.LINE_AA,4)
    rgba=np.empty((h,w,4),np.uint8)
    rgba[:,:,3]=mat
    rgba[:,:,:3]=np.rint(mat[:,:,None]*np.array([1.,.975,.94])).astype('uint8')
    return rgba
def stack(bg,figure,f,**options):
    bg=buffer(bg);figure=buffer(figure)
    if np.any(figure[:,:,:3]>figure[:,:,3:]):raise ValueError('premultiply the foreground')
    under=over(bg,rings(*bg.shape[:2],f,**options))
    return over(under,figure)
def check_coverage(on,off,foreground_alpha):
    if on.shape!=off.shape or foreground_alpha.shape!=on.shape[:2]:raise ValueError('mismatched frames')
    diff=np.max(np.abs(on[:,:,:3].astype('int16')-off[:,:,:3]),axis=2)
    core=foreground_alpha==255;clear=foreground_alpha==0
    if not core.any() or not clear.any():raise ValueError('matte needs opaque and transparent samples')
    return dict(blocked_pixels_changed=int(np.count_nonzero(diff[core])),visible_pixels_changed=int(np.count_nonzero(diff[clear])),max_leak=int(np.max(diff[core])))
def cuts(boundaries,flashes):
    if any(y<=x for x,y in zip(boundaries,boundaries[1:])):raise ValueError('ascending shot boundaries required')
    if len(set(flashes))!=len(flashes):raise ValueError('duplicate exposure')
    inside=boundaries[1:-1]
    sites=[[f for f in flashes if f in (k-1,k)] for k in inside]
    if any(len(v)!=1 for v in sites) or sorted(flashes)!=sorted(x[0] for x in sites):
        raise ValueError('one exposure on either side of each interior cut')
    return [x[0] for x in sites]
