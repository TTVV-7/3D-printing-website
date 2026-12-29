import sys; sys.path.insert(0,'/tmp/cut')
from cut import *
O='/mnt/project-files/coasters/post/pictures/'; W,Hh=2000,1600
def save(c,n): Image.fromarray(c.clip(0,255).astype(np.uint8)).save(O+n,quality=94)
z=740; a2=cv2.resize(al,(z,z),interpolation=cv2.INTER_AREA)
for tag,n in(("front","clean-1-fronts.jpg"),("back","clean-3-backs.jpg")):
    c=np.full((Hh,W,3),255,np.float32)
    for i,q in enumerate(arts): place(c,cv2.resize(flat(tag,q),(z,z),interpolation=cv2.INTER_AREA).astype(np.float32),a2,215+(i%2)*830,42+(i//2)*765,(8,12),18)
    save(c,n)
for t,ph_,n in((5,1135,"clean-2-in-holder.jpg"),(6,1136,"clean-4-holder.jpg")):
    m=np.load(f'/tmp/cut/m{t}.npy'); I=load(ph_)
    if t==6:                                   # a crumb on the bench touching the holder
        o=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25))); r=np.zeros_like(m); r[545:600,1215:1290]=1; r[615:645,1235:1290]=1; m=np.where(r==1,o,m)
    k_,l,s,_=cv2.connectedComponentsWithStats(1-m,connectivity=4)
    for j in range(1,k_):
        if s[j,4]<80: m[l==j]=1
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    ys,xs=np.where(m); b=(ys.min()-6,ys.max()+7,xs.min()-6,xs.max()+7); m=m[b[0]:b[1],b[2]:b[3]]; I=I[b[0]:b[1],b[2]:b[3]]
    f=min(1500/m.shape[1],1350/m.shape[0]); sz=(int(m.shape[1]*f),int(m.shape[0]*f))
    e=cv2.erode(m,np.ones((3,3),np.uint8)).astype(np.float32); a=np.clip(cv2.GaussianBlur(cv2.resize(e,sz,interpolation=cv2.INTER_CUBIC),(0,0),1.3),0,1)
    im=cv2.resize(I,sz,interpolation=cv2.INTER_CUBIC).astype(np.float32); c=np.full((Hh,W,3),255,np.float32)
    # soft shadow under it only
    sh=np.zeros((Hh,W),np.float32); cv2.ellipse(sh,(W//2+6,int((Hh+sz[1])/2-sz[1]*.33)),(int(sz[0]*.47),int(sz[1]*.36)),0,0,360,1,-1); c*=1-.42*cv2.GaussianBlur(sh,(0,0),26)[...,None]
    place(c,im,a,(W-sz[0])//2,(Hh-sz[1])//2,(0,0),1,0); save(c,n)
Z=np.zeros((1640,2020,3),np.uint8)
for i,n in enumerate(sorted(glob.glob(O+'clean-*'))): Z[(i//2)*820:(i//2)*820+800,(i%2)*1020:(i%2)*1020+1000]=cv2.resize(np.array(Image.open(n)),(1000,800),interpolation=cv2.INTER_AREA)
Image.fromarray(Z).save('/tmp/cut/s3.jpg',quality=92)
