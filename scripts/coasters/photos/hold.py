import sys; sys.path.insert(0,'/tmp/cut')
from cut import *
def silhouette(im,rect,sure=None,bg=()):
    m=np.full(im.shape[:2],cv2.GC_BGD,np.uint8); x0,y0,x1,y1=rect; m[y0:y1,x0:x1]=cv2.GC_PR_FGD
    if sure is not None: cv2.ellipse(m,sure,cv2.GC_FGD,-1)
    for p in bg: cv2.fillPoly(m,[np.int32(p)],cv2.GC_BGD)
    a,b=np.zeros((1,65)),np.zeros((1,65)); cv2.grabCut(im,m,None,a,b,8,cv2.GC_INIT_WITH_MASK); f=((m==1)|(m==3)).astype(np.uint8)
    n,l,s,_=cv2.connectedComponentsWithStats(f); return (l==1+np.argmax(s[1:,4])).astype(np.uint8)
sc=1512/1500
I5,I6,I8=load(1135),load(1136),load(1128); print(I5.shape,I6.shape,I8.shape)
E=lambda cx,cy,w,h,a:((cx*sc,cy*sc),(w*sc,h*sc),a)
m5=silhouette(I5,[int(v*sc) for v in(310,690,1200,1440)],E(750,1010,700,440,0))
m6=silhouette(I6,[int(v*sc) for v in(270,320,1330,1280)],E(785,830,820,640,20))
for t,I,m in((5,I5,m5),(6,I6,m6)):
    v=I.copy(); v[m==0]=(255,0,255); ys,xs=np.where(m); Image.fromarray(v[ys.min()-10:ys.max()+10,xs.min()-10:xs.max()+10]).save(f'/tmp/cut/m{t}.png'); np.save(f'/tmp/cut/m{t}.npy',m)
v=load(1128); Image.fromarray(v).resize((966,1288)).save('/tmp/cut/v8.jpg')
