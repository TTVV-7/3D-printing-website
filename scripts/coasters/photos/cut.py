import sys; sys.path.insert(0,'/tmp/cut')
from fit import *
H=pickle.load(open('/tmp/cut/H.pkl','rb')); ph={"front":load(1127),"back":load(1133)}
series,arts=draw.SETS["world-drive"]
g=ph["back"].copy()
def ring(H,r): t=np.linspace(0,2*np.pi,200); return np.int32(cv2.perspectiveTransform(np.float32([[N/2+r*S*np.cos(a),N/2+r*S*np.sin(a)] for a in t])[:,None],H))
for n in("Moon rover","Flying saucer"): cv2.fillPoly(g,[ring(H[("back",n)],50.5)],(90,60,40))
for n in("Open road","Tugboat"):
    half=g.copy(); half[:, 660:]=0 if n=="Open road" else half[:,660:]
    if n=="Tugboat": half[:,:1180]=0
    kp=sift.detectAndCompute(cv2.cvtColor(half,cv2.COLOR_RGB2GRAY),None); H[("back",n)],ok,m=match(paint(backs.back(n,series)),half,kp); print(n,ok,m)
# each coaster, seen straight on, cut at its rim
M=900; k=M/N
A=np.array([[k,0,0],[0,k,0],[0,0,1]]); yy,xx=np.mgrid[0:M*2,0:M*2]; al=np.clip((49.55*S*k*2-np.hypot(xx-M+.5,yy-M+.5))/2+.5,0,1); al=cv2.resize(al,(M,M),interpolation=cv2.INTER_AREA)
def flat(tag,n):
    big=cv2.warpPerspective(ph[tag],np.diag([k*2,k*2,1])@np.linalg.inv(H[(tag,n)]),(M*2,M*2),flags=cv2.INTER_CUBIC); return cv2.resize(big,(M,M),interpolation=cv2.INTER_AREA)
def place(canvas,im,a,x,y,sh=(10,16),blur=22,dark=.38):
    h,w=a.shape; s=np.zeros(canvas.shape[:2],np.float32); s[y+sh[1]:y+sh[1]+h,x+sh[0]:x+sh[0]+w]=a[:canvas.shape[0]-y-sh[1],:canvas.shape[1]-x-sh[0]]; s=cv2.GaussianBlur(s,(0,0),blur)*dark
    canvas*=(1-s[...,None]); r=canvas[y:y+h,x:x+w]; r[:]=r*(1-a[...,None])+im*a[...,None]
if __name__=="__main__":
    for tag in("front","back"):
        c=np.full((2000,2000,3),255,np.float32)
        for i,n in enumerate(arts): place(c,flat(tag,n).astype(np.float32),al,75+(i%2)*950,70+(i//2)*950)
        Image.fromarray(c.clip(0,255).astype(np.uint8)).save(f'/tmp/cut/clean-{tag}.jpg',quality=94)
    # the holder photos and the stack: silhouette by GrabCut
    U='/root/.claude/uploads/7e58914e-7f8c-5df9-8fdd-b5221c3f2983/'
