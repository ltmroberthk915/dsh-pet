"""Measure whole-sprite registration and travel for the business whale.

Reads the packaged artwork without rewriting any palette or drawing. All
coordinates are pixel centres, in the 192 x 128 reference grid. The online
player uses rigid translation + uniform scale, shared by the five palettes.
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image
from scipy.ndimage import label

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'assets/blue-whale-business'
ORDER = ['idle', 'running-right', 'running-left', 'waving', 'jumping',
         'failed', 'waiting', 'running', 'review']
Y, X = np.indices((128, 192), dtype=float) + .5
ATLAS = np.array(Image.open(BASE / 'palettes/ds.png').convert('RGBA'))
for path in (BASE / 'palettes').glob('*.png'):
    assert np.array_equal(np.array(Image.open(path).getchannel('A')), ATLAS[:, :, 3]), path
cells = ATLAS.reshape(9,128,8,192,4).transpose(0,2,1,3,4)
assert np.array_equal(cells[1, :, :, ::-1, 3], cells[2, :, :, :, 3])


def landmarks(row, col):
    r,g,b,a = cells[row,col].astype(float).transpose(2,0,1)
    body = a > 210
    # Ignore the star, orange and cyan rings, laptop and report. Exclude
    # translucent outer glows from mass but keep them inside the safe frame.
    if row == 4:
        body &= ~((X > 106) & (Y < 43) & (g > 170))
    if row == 5:
        body &= ~((r > 175) & (g < 165) & (b < 100))
    if row == 6:
        body &= ~((X > 136) & (Y < 56) & (g > 160))
    if row == 7:
        body &= ~((X >= 123) & (Y > 52) & (g > 105) & (b-r >= 28))
    if row == 8:
        body &= X < 136
    parts,_ = label(body)
    mask = parts == np.bincount(parts.ravel())[1:].argmax()+1
    eye = (r<20) & (b<36) & (g<22) & (a>210) & (X>67) & (Y<72)
    return mask, eye, a >= 16, (r*.2126 + g*.7152 + b*.0722)[mask].mean()


def measure():
    poses, report = {}, {}
    for row, action in enumerate(ORDER):
        if row == 2:
            poses[action] = [[-dx,dy,scale,light,-angle] for dx,dy,scale,light,angle in poses['running-right']]
            continue
        frames = [landmarks(row,i) for i in range(8)]
        median = np.median([f[3] for f in frames])
        poses[action] = []
        stats = []
        for i,(mask,eye,outline,light) in enumerate(frames):
            x,y = X[mask].mean(),Y[mask].mean()
            base = np.percentile(Y[mask],99.7)
            before = [x,y,base,mask.sum()]
            # Keep apparent mass consistent, even when the tail is raised.
            scale = np.clip(np.sqrt(5350 / mask.sum()),.95,1.085)
            angle = 0.
            dx = -scale*(x-96)
            dy = .48*(-scale*(y-64)) + .52*(36-scale*(base-64))
            if row == 1:
                # A moving tail shifts the centroid. Give the face priority.
                # Match the eye, centre of mass and lower contour together.
                # Only rigid pitch is varied. Do not reshape the tail or fins.
                best = None
                for degree in np.linspace(-6.,6.,49):
                    c,s = np.cos(np.radians(degree)),np.sin(np.radians(degree))
                    def local(mx,my):
                        return (mx-96)*c-(my-64)*s+96,(mx-96)*s+(my-64)*c+64
                    cx,cy = local(x,y)
                    ex,ey = local(X[eye].mean(),Y[eye].mean())
                    bottom = np.percentile(local(X[mask],Y[mask])[1],99.7)
                    ex,ey = scale*(ex-96)-15.5,scale*(ey-64)+4.7
                    mx,my,by = scale*(cx-96),scale*(cy-64),scale*(bottom-64)-36
                    u,v = -(mx+.9*ex)/1.9,-(my+1.3*ey+by)/3.3
                    cost = (mx+u)**2+.9*(ex+u)**2+(my+v)**2+1.3*(ey+v)**2+(by+v)**2+.035*degree**2
                    best = min(best or (1e6,), (cost,degree,u,v,cx,cy,bottom))
                _,angle,dx,dy,x,y,base = best
            if row == 4:
                # Compress, launch, crest, land. Never let the star lower the body.
                dy = -scale*(y-64) + [0,1.5,0,-2,-5,-3,1,0][i]
            tx,ty = X[outline]-96,Y[outline]-64
            c,s = np.cos(np.radians(angle)),np.sin(np.radians(angle))
            u,v = scale*(tx*c-ty*s),scale*(tx*s+ty*c)
            dx = np.clip(dx, 3-96-u.min(), 189-96-u.max())
            dy = np.clip(dy, 3-64-v.min(), 125-64-v.max())
            light_correction = np.clip(median / light, .94, 1.06)
            poses[action].append([round(float(v),4) for v in [dx,dy,scale,light_correction,angle]])
            stats.append([*before,96+dx+scale*(x-96),64+dy+scale*(y-64),
                          64+dy+scale*(base-64),mask.sum()*scale**2])
        values = np.asarray(stats)
        report[action] = {k:[round(float(v),2) for v in np.ptp(values[:,start:start+4],axis=0)]
                          for k,start in [('before',0),('after',4)]}
        assert np.ptp(values[:,4]) < 2.2
        assert np.ptp(values[:,7]) < 4
    return poses,report


if __name__ == '__main__':
    poses,report = measure()
    output = ROOT / 'src/client/business-poses.generated.ts'
    output.write_text('// scripts/measure-business-whale.py  dx, dy, uniform scale, relative luminance, pitch (degrees)\n'
                      'export const businessPoses = ' + json.dumps(poses,separators=(',',':')) + ' as const\n',encoding='utf8')
    print('Ranges in each action: body centre x/y, bottom, opaque area')
    for name,data in report.items():
        print(name, data)
