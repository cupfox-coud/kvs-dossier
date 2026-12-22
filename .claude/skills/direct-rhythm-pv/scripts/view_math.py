"""Small cut corrections for a known 3D scene, right-handed, camera looks down -Z.
Camera basis columns are world right, up, back. Pixels originate at upper left.
Use the camera and subject matrices at frame center before optical effects.
This does not infer a 3D camera from a single point seen in footage."""
import numpy as np
def unit(x):
    r=np.linalg.norm(x)
    if r<1.e-9:raise ValueError("undefined direction")
    return np.asarray(x,dtype=float)/r
def axes(right,back):
    z=unit(back);y=unit(np.cross(z,right));x=unit(np.cross(y,z))
    return np.stack((x,y,z),axis=1)
def point_on_ray(xy,depth,basis,tan_half_fov,frame=(1920.,1080.)):
    """Return a world-space vector from eye to a point of given view depth."""
    if depth<=0 or tan_half_fov<=0:raise ValueError('positive view depth and lens tangent required')
    w,h=frame
    return basis@np.array([(2.*xy[0]-w)/h*tan_half_fov,(h-2.*xy[1])/h*tan_half_fov,-1.])*depth
def project_point(world,eye,basis,tan_half_fov,frame=(1920.,1080.)):
    w,h=frame
    x,y,z=basis.T@(np.asarray(world)-eye)
    if z>=0. or tan_half_fov<=0.:raise ValueError('point outside forward view')
    return np.array([w*.5-x*h/(2*z*tan_half_fov),h*.5+y*h/(2*z*tan_half_fov),-z])
def angles(basis):
    """Extract roll in degrees for the look-at convention using world Y up."""
    y=unit(np.cross(basis[:,2],unit(np.cross([0.,1.,0.],basis[:,2]))))
    x=unit(np.cross(y,basis[:,2]))
    return np.rad2deg(np.arctan2(np.dot(y,basis[:,0]),np.dot(x,basis[:,0])))
def track_shift(current,desired,depth,basis,tan_half_fov,frame=(1920.,1080.)):
    """Add result to eye AND target. Rebuild view, attached graphics and flares."""
    return point_on_ray(current,depth,basis,tan_half_fov,frame)-point_on_ray(desired,depth,basis,tan_half_fov,frame)
def self_test():
    m=axes([1.,.27,.32],[-.6,.2,.9])
    xy=np.array([377.,283.])
    offset=point_on_ray(xy,8.,m,.46)
    eye=np.array([1.,2.,3.])
    p=project_point(eye+offset,eye,m,.46)
    assert np.allclose(p,[377.,283.,8.])
    target=[1120.,612.]
    shift=track_shift(p[:2],target,8.,m,.46)
    assert np.allclose(project_point(eye+offset,eye+shift,m,.46),[*target,8.])
    assert np.allclose(m.T@m,np.eye(3))
    print('camera round trip and track shift passed')
if __name__=='__main__':self_test()
