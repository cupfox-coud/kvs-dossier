"""Three checks per domain using only procedural test buffers and the bundled control tables."""
import json,math,pathlib
import numpy as np,cv2 as cv
import motion as m,layout as l,texture as tx
root=pathlib.Path(__file__).resolve().parents[1]
def check():
    stats={}
    rigs={k:list(m.samples(k)) for k in m.COUNTS}
    assert all(len(v)==m.COUNTS[k] for k,v in rigs.items())
    for k,v in rigs.items():
        assert all(math.isfinite(n)for row in v for n in row.values() if n is not None)
        assert all(abs(2*v[i]['x']-q['x'])<1e-6 for i,q in enumerate(m.samples(k,width=3840)))
        assert len(list(m.samples(k,2*len(v)-1)))==2*len(v)-1
    rows=rigs['type']
    for name in ('center','upper','stem','lower'):
        d=np.diff([[p[name+'_x'],p[name+'_y']]for p in rows],axis=0)
        acc=np.linalg.norm(np.diff(d,axis=0)[32:47],axis=1).max()
        assert acc<.61 and np.linalg.norm(d[30:49],axis=1).min()>1.25
        stats['accel_'+name]=round(float(acc),5)
    w=rigs['window']
    assert all(p['gate_y']==347 and p['gate_h']==374 for p in w)
    vx=-np.diff([p['x'] for p in w])
    assert np.all(np.diff(vx)<0) and vx[-1]>3.35 and abs(vx.sum()-850.8)<.001
    assert all(abs(p['left']+p['width']-1920)<1e-6 for p in rigs['lake'])
    assert min(x['step'] for x in rigs['dive'][1:])>.15
    for k in ['pull','lake','title']:assert rigs[k][-1]['step']>.1
    stats['samples']=sum(map(len,rigs.values()))
    assert len(m.CURVES)==28
    for k in m.CURVES:
        assert m.bez(k,0)==0 and m.bez(k,1)==1 and all(math.isfinite(m.bez(k,i/24))for i in range(25))
    seq=json.loads((root/'templates/sequence.json').read_text())
    assert l.cuts(seq['boundaries'],seq['flashes'])==seq['flashes']
    for a in [[44,45,112,200,248],[8,112,200,248],[44,112,248]]:
        try:l.cuts(seq['boundaries'],a)
        except ValueError:continue
        raise AssertionError('bad timing accepted')
    h,w=360,640;bg=np.empty((h,w,4),np.uint8);bg[:,:,3]=255
    bg[:,:,:3]=np.linspace(30,190,w).round().astype('uint8')[None,:,None]
    fig=np.zeros_like(bg);cv.ellipse(fig,(330,230),(75,113),20,0,360,(20,30,50,255),-1,cv.LINE_AA)
    for f in (17,45,79):
        before=tx.over(bg,fig);after=l.stack(bg,fig,f);oc=l.check_coverage(after,before,fig[:,:,3])
        assert oc['max_leak']==0 and oc['visible_pixels_changed']>120
    stats.update(oc)
    band=tx.optical_window(after,0);y0,y1=round(h*347/1080),round(h*721/1080)
    assert np.array_equal(band[:y0],after[:y0]) and np.array_equal(band[y1:],after[y1:]) and not np.array_equal(band,after)
    assert np.array_equal(tx.frost(bg,0),bg)
    heights=[];delta=[]
    for age in np.linspace(0,1,13):
        p=tx.frost(bg,float(age));g=tx.frost(fig,float(age),glyph=True)
        assert np.array_equal(g[:,:,3],fig[:,:,3])
        heights.append(float(np.abs(p[:,:,:3].astype(float)-bg[:,:,:3]).mean()))
        delta.append(float(np.abs(g[:,:,:3].astype(float)-fig[:,:,:3]).mean()))
    assert min(np.diff(heights))>=-.02 and min(np.diff(delta))>=-.02 and min(heights[-1],delta[-1])>.1
    dark=bg.copy();dark[:,:,:3]=28
    light=bg.copy();light[:,:,:3]=220
    transmission=tx.frost(light,1.)[:,:,:3].astype(float)-tx.frost(dark,1.)[:,:,:3]
    assert np.median(transmission)>120
    stats['base_contrast_median']=float(np.median(transmission))
    for name in tx.LOOKS:
        lut=tx.cube(name)
        assert lut.min()>=0 and lut.max()<=255
        plate=tx.grade(after,name,4)
        assert plate.shape==after.shape and np.all(plate[:,:,3]==255)
        assert np.array_equal(plate,tx.grade(after,name,4))
        assert not np.array_equal(plate,tx.grade(after,name,5))
    stats['looks']=len(tx.LOOKS)
    return stats
if __name__=='__main__':print(json.dumps(check(),indent=2))
