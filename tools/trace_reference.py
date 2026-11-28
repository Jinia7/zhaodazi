from PIL import Image
import numpy as np
from collections import deque
import json
im=np.array(Image.open(r'D:\123\屏幕截图 2026-11-28 234100.png').convert('RGB')).astype(float)
colors=[(253,99,90),(255,206,0),(254,160,0),(52,134,245),(205,182,226)]
results=[]
for index,c in enumerate(colors):
    m=np.linalg.norm(im-np.array(c),axis=2)<42
    m[:80,:]=False;m[:, :26]=False;m[:,200:]=False
    # Closing joins compression gaps without removing edge shape.
    def dilation(a):
        p=np.pad(a,1);return np.logical_or.reduce([p[dy:dy+a.shape[0],dx:dx+a.shape[1]] for dy in range(3) for dx in range(3)])
    def erosion(a):
        p=np.pad(a,1,constant_values=True);return np.logical_and.reduce([p[dy:dy+a.shape[0],dx:dx+a.shape[1]] for dy in range(3) for dx in range(3)])
    m=erosion(dilation(m))
    seen=np.zeros(m.shape,bool);components=[]
    for yy,xx in zip(*np.where(m)):
        if seen[yy,xx]:continue
        q=deque([(yy,xx)]);seen[yy,xx]=True;pts=[]
        while q:
            y,x=q.popleft();pts.append((y,x))
            for ny,nx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)):
                if 0<=ny<m.shape[0] and 0<=nx<m.shape[1] and m[ny,nx] and not seen[ny,nx]:seen[ny,nx]=True;q.append((ny,nx))
        components.append(pts)
    pts=max(components,key=len);ys=[p[0] for p in pts];xs=[p[1] for p in pts]
    x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys)
    a=np.zeros((y1-y0+3,x1-x0+3),bool)
    for y,x in pts:a[y-y0+1,x-x0+1]=True
    outside=np.zeros(a.shape,bool);q=deque([(0,0)]);outside[0,0]=True
    while q:
        y,x=q.popleft()
        for ny,nx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)):
            if 0<=ny<a.shape[0] and 0<=nx<a.shape[1] and not a[ny,nx] and not outside[ny,nx]:outside[ny,nx]=True;q.append((ny,nx))
    filled=~outside
    edges={}
    for y,x in zip(*np.where(filled)):
        if not filled[y-1,x]:edges[(x,y)]=(x+1,y)
        if not filled[y,x+1]:edges[(x+1,y)]=(x+1,y+1)
        if not filled[y+1,x]:edges[(x+1,y+1)]=(x,y+1)
        if not filled[y,x-1]:edges[(x,y+1)]=(x,y)
    start=min(edges,key=lambda p:(p[1],p[0]));contour=[start];cur=edges[start]
    while cur!=start and len(contour)<10000:contour.append(cur);cur=edges[cur]
    def rdp(points,eps):
        if len(points)<3:return points
        a,b=np.array(points[0],float),np.array(points[-1],float);v=b-a
        ds=[np.linalg.norm(np.array(p)-a) if np.linalg.norm(v)==0 else abs(v[0]*(p[1]-a[1])-v[1]*(p[0]-a[0]))/np.linalg.norm(v) for p in points]
        k=int(np.argmax(ds))
        if ds[k]>eps:return rdp(points[:k+1],eps)[:-1]+rdp(points[k:],eps)
        return [points[0],points[-1]]
    half=len(contour)//2
    simp=rdp(contour[:half+1],.7)[:-1]+rdp(contour[half:]+[start],.7)[:-1]
    coords=[(x-1,y-1) for x,y in simp]
    path='M'+' L'.join(f'{x},{y}' for x,y in coords)+' Z'
    obj={'color':c,'bounds':[x0,y0,x1+1,y1+1],'width':x1-x0+1,'height':y1-y0+1,'path':path}
    print(index,obj);results.append(obj)
from pathlib import Path
Path(r'C:\Users\Lenovo\WorkBuddy\2026-11-27-19-39-49\outputs\reference_shapes.json').write_text(json.dumps(results),encoding='utf-8')
