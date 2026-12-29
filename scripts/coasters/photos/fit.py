import sys; sys.path.insert(0,'/mnt/project-files/coasters/source'); sys.argv=['x','/tmp/h']
import cv2,numpy as np,glob,backs,draw,pickle
from PIL import Image,ImageOps
C={"black":(70,70,74),"white":(245,244,240),"blue":(25,45,200),"orange":(245,200,30)}
N=1200; S=N/104        # px per mm, coaster radius 50 -> 52 margin
def paint(layers):
    im=np.zeros((N,N,3),np.uint8); im[:]=(110,80,60)
    cv2.circle(im,(N//2,N//2),int(50*S),C["black"],-1,cv2.LINE_AA)
    for c,g in layers.items():
        if c=="black": continue
        for p in getattr(g,"geoms",[g]):
            if p.geom_type!="Polygon":continue
            cv2.fillPoly(im,[np.int32([[N/2+x*S,N/2-y*S] for x,y in r.coords]) for r in (p.exterior,*p.interiors)],C[c],cv2.LINE_AA)
    return im
def load(n): return np.array(ImageOps.exif_transpose(Image.open(glob.glob(f'/root/.claude/uploads/7e58914e-7f8c-5df9-8fdd-b5221c3f2983/*IMG_{n}.jpeg')[0])).convert('RGB'))
sift=cv2.SIFT_create(12000,contrastThreshold=.01)
def match(ref,photo,kp=None):
    k1,d1=sift.detectAndCompute(cv2.GaussianBlur(cv2.cvtColor(ref,cv2.COLOR_RGB2GRAY),(0,0),2),None); k2,d2=kp
    m=[a for a,b in cv2.BFMatcher().knnMatch(d1,d2,k=2) if a.distance<.8*b.distance]
    H,ok=cv2.findHomography(np.float32([k1[a.queryIdx].pt for a in m]),np.float32([k2[a.trainIdx].pt for a in m]),cv2.USAC_MAGSAC,6,maxIters=50000,confidence=.9999)
    return H,int(ok.sum()) if ok is not None else 0,len(m)
if __name__=="__main__":
    series,arts=draw.SETS["world-drive"]; out={}
    for tag,photo in (("front",load(1127)),("back",load(1133))):
        kp=sift.detectAndCompute(cv2.cvtColor(photo,cv2.COLOR_RGB2GRAY),None); vis=photo.copy()
        for n,f in arts.items():
            ref=paint(f().tiles() if tag=="front" else backs.back(n,series))
            H,ok,m=match(ref,photo,kp); print(tag,n,ok,m)
            t=np.linspace(0,2*np.pi,200); c=np.float32([[N/2+50*S*np.cos(a),N/2+50*S*np.sin(a)] for a in t])[:,None]
            if H is not None: cv2.polylines(vis,[np.int32(cv2.perspectiveTransform(c,H))],True,(0,255,0),5); out[(tag,n)]=H
        Image.fromarray(vis).resize((photo.shape[1]//2,photo.shape[0]//2)).save(f'/tmp/cut/fit-{tag}.jpg')
    pickle.dump(out,open('/tmp/cut/H.pkl','wb'))
