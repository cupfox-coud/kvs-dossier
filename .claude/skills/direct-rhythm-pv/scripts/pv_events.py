"""Exchange local frame numbers between the scan, flow and comparison tools."""
import csv,json
from pathlib import Path
def event_list(path):
    events={'target':set(),'cut':set(),'exclude':set(),'check':set()}
    if not path:return events
    with Path(path).open(encoding='utf-8-sig',newline='') as f:
        for i,r in enumerate(csv.DictReader(f),2):
            index=int(r['f']);kind=r['kind'].strip().lower()
            if kind not in events or index<0:raise ValueError(f'Invalid event row {i}: {r}')
            events[kind].add(index)
    return events

def sidecar(path):return Path(str(path)+'.meta.json')
def save_meta(path,data):
    sidecar(path).write_text(json.dumps(data,indent=2,ensure_ascii=False),encoding='utf8')
def validate_pair(old,new):
    paths=[sidecar(p) for p in (old,new)]
    if not any(p.exists() for p in paths):
        print('Warning: no flow metadata. Check ROI and widths manually.')
        return {}
    if not all(p.exists() for p in paths):
        raise ValueError('Only one input has metadata. Re-run both flow measurements.')
    a,b=[json.loads(p.read_text(encoding='utf8')) for p in paths]
    for k in ['method','analysis_w','analysis_h','scale_to','roi','cuts']:
        if k not in a or k not in b or a[k]!=b[k]:
            raise ValueError('Incompatible flow settings: '+k)
    return {k:a[k] for k in ('method','analysis_w','analysis_h','scale_to','roi','cuts')}
