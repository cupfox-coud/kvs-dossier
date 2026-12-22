"""Compare an on/off print pair in native resolution. A separate matte selects text.
Use two opaque lossless RGB PNGs with the same timing, camera, noise and sampling.
No inference about typography or causality is made from a changed pixel alone."""
from pathlib import Path
import argparse,hashlib,json
import numpy as np
from PIL import Image
def load(p):
    with Path(p).open('rb') as stream:
        head=stream.read(26)
    if len(head)!=26 or head[:8]!=b'\x89PNG\r\n\x1a\n' or head[24]!=8:
        raise ValueError('Use original 8-bit PNGs for code-level differences')
    with Image.open(p) as im:
        if im.format!='PNG' or im.mode not in ('RGB','RGBA'):
            raise ValueError('Use 8-bit RGB PNGs on one common opaque background')
        if ('transparency' in im.info or im.mode=='RGBA') and im.convert('RGBA').getchannel('A').getextrema()!=(255,255):
            raise ValueError('Flatten both exposures over the same background first')
        return np.asarray(im.convert('RGB'))
def coverage(d,m,threshold):
    p=d[m]
    if not p.size:raise ValueError('Region contains no included pixels')
    k=int((p>=threshold).sum())
    return {'included':int(p.size),'changed':k,'percent':round(100*k/p.size,6),
            'mean_max_channel':round(float(p.mean()),5),'max_channel':int(p.max())}
def compare(on,off,threshold=12,mask=None,box=None,cutoff=128):
    if not (1<=threshold<=255 and 1<=cutoff<=255):raise ValueError('Use 1..255 cutoffs')
    if on.shape!=off.shape or on.ndim!=3 or on.shape[-1]!=3:raise ValueError('Mismatched image dimensions')
    diff=np.abs(on.astype(np.int16)-off.astype(np.int16)).max(axis=2)
    h,w=diff.shape;allpix=np.ones((h,w),bool)
    summary=dict(width=w,height=h,threshold=threshold,full=coverage(diff,allpix,threshold))
    if box is not None:
        x,y,X,Y=box
        if not (0<=x<X<=w and 0<=y<Y<=h):raise ValueError('Box must lie inside both frames')
        roi=np.zeros_like(allpix);roi[y:Y,x:X]=True
        summary['box']=list(box);summary['region']=coverage(diff,roi,threshold)
    if mask is not None:
        if mask.shape!=(h,w):raise ValueError('Matte resolution differs from the pair')
        summary['matte_cutoff']=cutoff
        summary['matte']=coverage(diff,mask>=cutoff,threshold)
    return summary,diff
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('on',type=Path);p.add_argument('off',type=Path)
    p.add_argument('--matte',type=Path,help='8-bit grayscale PNG. White selects full-value letter strokes.')
    p.add_argument('--box',type=int,nargs=4,metavar=('L','T','R','B'),help='half-open rectangle, independent of matte')
    p.add_argument('--threshold',type=int,default=12)
    p.add_argument('--cutoff',type=int,default=128)
    p.add_argument('--map',type=Path,help='Lossless maximum channel difference PNG in 8-bit code values')
    p.add_argument('--json',type=Path)
    a=p.parse_args()
    jobs=[x.resolve() for x in (a.json,a.map) if x]
    if a.map and a.map.suffix.lower()!='.png':p.error('--map must be a PNG')
    sources={x.resolve() for x in (a.on,a.off,a.matte) if x}
    if len(set(jobs))!=len(jobs) or any(x in sources for x in jobs):p.error('Use different output paths')
    mask=None
    if a.matte:
        with Image.open(a.matte) as im:
            if im.mode!='L' or im.format!='PNG':p.error('Use a grayscale L-mode PNG matte')
            mask=np.array(im)
    try:s,d=compare(load(a.on),load(a.off),a.threshold,mask,a.box,a.cutoff)
    except ValueError as exc:p.error(str(exc))
    s['sha256']={n:hashlib.sha256(path.read_bytes()).hexdigest() for n,path in [('on',a.on),('off',a.off),('matte',a.matte)] if path}
    body=json.dumps(s,indent=2)
    print(body)
    if a.json:
        a.json.parent.mkdir(parents=True,exist_ok=True)
        a.json.write_text(body+'\n',encoding='utf8')
    if a.map:
        a.map.parent.mkdir(parents=True,exist_ok=True)
        Image.fromarray(d.astype('u1')).save(a.map)
if __name__=='__main__':main()
