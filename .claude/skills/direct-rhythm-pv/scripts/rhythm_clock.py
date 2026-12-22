"""A position clock made by integrating positive velocity pulses. Accept frames OR seconds.
Use one instance per unbroken traversal. Do not remap music, the shutter index for 1-frame
artwork, or a UI whose states were timed explicitly. All times share one unit."""
import math
from bisect import bisect_right

def limit(x):return min(1.,max(0.,x))
def smooth(x):
    u=limit(x)
    return u*u*u*(10+u*(-15+6*u))
def area(x):
    # Integral of the compact velocity pulse (1 - x^2)^3.
    z=max(-1.,min(1.,x))
    return z-z**3+.6*z**5-z**7/7.
def hermite(t0,t1,x0,x1,v0,v1,t):
    """Cubic Hermite, slopes in position per time unit. Unwrap angles before use."""
    if not t1>t0:raise ValueError('empty interval')
    d=t1-t0;u=limit((t-t0)/d)
    return (1.-u)**2*((1.+2.*u)*x0+d*u*v0)+u*u*((3.-2.*u)*x1+d*(u-1.)*v1)
def correction(t,at,width,offset,velocity):
    """Compact correction with prescribed value and derivative at 'at'. C2 at both ends."""
    if width<=0:raise ValueError('positive width required')
    u=t-at
    return (offset+velocity*u)*(1.-smooth(abs(u)/width))
def land(t,start,stop,p0,p1,v0,v1,apex,rise,fall):
    """Land at p1 with specified endpoint velocities. Arguments in one time unit.
    A compact asymmetric pulse carries the remaining distance. Works with scalars
    or NumPy vectors. Check for direction reversal when endpoint speeds are high.
    """
    if not start<apex<stop or min(rise,fall)<=0. or apex-rise<start or apex+fall>stop:
        raise ValueError('the pulse must fit inside the landing interval')
    duration=stop-start
    u=limit((t-start)/duration)
    integral=u**4*(2.5-3.*u+u*u)
    coast=duration*(v0*u+(v1-v0)*integral)
    residue=p1-p0-(v0+v1)*(.5*duration)
    h=area(1.)
    width=rise if t<apex else fall
    gain=(rise*h+width*area((t-apex)/width))/((rise+fall)*h)
    return p0+coast+residue*gain
class Clock:
    def __init__(self,start,stop,pulses=(),floor=1.):
        data=[start,stop,floor]
        if stop<=start or floor<=0:raise ValueError('positive duration and floor required')
        self.start,self.stop,self.floor=start,stop,floor
        self.pulses=[]
        for when,radius,height in pulses:
            if radius<=0 or height<0:raise ValueError('positive radius and nonnegative height required')
            self.pulses.append((when,radius,height,area((start-when)/radius)))
            data.extend([when,radius,height])
        if not all(math.isfinite(x) for x in data):raise ValueError('non-finite inputs')
        self.scale=(stop-start)/self._integral(stop)
    def _integral(self,t):
        return (t-self.start)*self.floor+sum(a*w*(area((t-c)/w)-left) for c,w,a,left in self.pulses)
    def rate(self,t):
        return self.scale*(self.floor+sum(a*(1.-((t-c)/w)**2)**3 for c,w,a,_ in self.pulses if abs(t-c)<w))
    def __call__(self,t):
        if t<=self.start:return self.start
        if t>=self.stop:return self.stop
        return self.start+self._integral(t)*self.scale
    def inverse(self,y):
        if not self.start<=y<=self.stop:raise ValueError('out of range')
        low,high=self.start,self.stop
        for _ in range(48):
            m=(low+high)/2
            if self(m)<y:low=m
            else:high=m
        return (low+high)/2
def self_test():
    c=Clock(0,60,[(12,6,1.8),(37,9,.9)])
    z=[c(i*.25) for i in range(241)]
    assert z[0]==0 and z[-1]==60 and all(b>a for a,b in zip(z,z[1:]))
    assert abs(c.inverse(c(17.333))-17.333)<1e-9
    assert abs((c(33.0001)-c(32.9999))/.0002-c.rate(33))<1e-6
    assert abs(correction(55,45,10,5,6))<1e-10
    assert abs(hermite(13,29,4,28,1.5,1.5,19)-13.)<1.e-9
    p=lambda t:land(t,1,26,120.,46.,-.6,-1.2,11,10,14)
    assert abs(p(1)-120.)<1.e-9 and abs(p(26)-46.)<1.e-9
    assert abs((p(1.001)-p(1.))/.001+.6)<1.e-6
    assert abs((p(26.)-p(25.999))/.001+1.2)<1.e-6
    print('clock tests passed')
if __name__=='__main__':self_test()
