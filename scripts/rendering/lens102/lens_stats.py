"""Compare saved Play captures, with no image registration or score.
Usage: python3 -B lens_stats.py PATH_TO_PETITMAKER PATH_TO_LENS [subsequent rounds...]
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

repo, root = map(Path,sys.argv[1:3])
reference = repo/'artifacts/visual-regression/extra-refs/P10.png'
player = [(279,405,578,540),(455,237,602,339),(652,391,848,510)]
play = [(170,200,271,327),(190,93,275,184),(962,213,1211,296)]

def measure(path, windows, size):
    img = np.array(Image.open(path).convert('RGB'))
    assert tuple(img.shape[:2]) == size
    out = {}
    for name, (x,y,u,v) in zip(('lowerLeft','middleLeft','right'),windows):
        rgb = img[y:v,x:u].reshape(-1,3).astype(np.float64)
        leaf = rgb[rgb[:,1] > rgb[:,0]]
        lum = leaf @ np.array([.2126,.7152,.0722])
        out[name] = dict(xyxy=[x,y,u,v],greenAboveRed=len(leaf),total=len(rgb),
             mean=leaf.mean(0).round(2).tolist(), median=np.median(leaf,axis=0).tolist(),
             luminance=np.percentile(lum,[10,50,90]).round(2).tolist())
    return out

evidence = dict(P10=measure(reference, player, (1080,1920)))
for run in (sys.argv[3:] if len(sys.argv) >= 5 else ['101'] + sys.argv[3:]):
    evidence[run]=measure(root/(run+'-G-hq/frame.png'), play, (720,1280))
print(json.dumps(evidence,ensure_ascii=False,indent=2))
