"""Add plate preview pictures to a Bambu/Orca project file. usage: python3 previews.py IN.3mf OUT.3mf"""
import sys, io, re, json, zipfile, numpy as np
from PIL import Image
import xml.etree.ElementTree as ET
NS = '{http://schemas.microsoft.com/3dmanufacturing/core/2015/02}'
KEYS = (('thumbnail_file', 'plate'), ('thumbnail_no_light_file', 'plate_no_light'), ('top_file', 'top'), ('pick_file', 'pick'))
parts_col = {}; S = 2
def draw(objs,elev,azim,W,H,bed=False,pad=1.06):
    W*=S;H*=S
    e,a=np.radians(elev),np.radians(azim); fwd=-np.array([np.cos(e)*np.cos(a),np.cos(e)*np.sin(a),np.sin(e)])
    r=np.array([-np.sin(a),np.cos(a),0]); u=np.cross(r,fwd)
    tris=[];cols=[]
    if bed:
        q=np.array([[0,0,-.3],[270,0,-.3],[270,270,-.3],[0,270,-.3]],float); tris.append(q[[[0,1,2],[0,2,3]]]); cols+=[(.83,.85,.88)]*2
    for parts in objs:
        for i,(v,f) in enumerate(parts): tris.append(v[f].astype(float)); cols+=[parts_col[id(parts)][i]]*len(f)
    t=np.concatenate(tris); c=np.array(cols); p=t.reshape(-1,3); X=p@r;Y=p@u
    s=min(W/(np.ptp(X)*pad),H/(np.ptp(Y)*pad)); xc=(X.max()+X.min())/2; yc=(Y.max()+Y.min())/2
    X=((t@r)-xc)*s+W/2; Y=H/2-((t@u)-yc)*s; Z=t@fwd
    n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
    L=-fwd*.55+u*.6-r*.35; L/=np.linalg.norm(L); sh=.42+.58*np.clip(n@L,0,1)
    zb=np.full((H,W),1e9); im=np.ones((H,W,3))
    for i in range(len(t)):
        x,y,z=X[i],Y[i],Z[i]; d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
        if abs(d)<1e-9 or n[i]@fwd>0: continue
        x0,x1=max(0,int(x.min())),min(W-1,int(x.max())+1); y0,y1=max(0,int(y.min())),min(H-1,int(y.max())+1)
        if x1<x0 or y1<y0: continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        a0=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/d; a1=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/d; a2=1-a0-a1
        zz=a0*z[0]+a1*z[1]+a2*z[2]; sub=zb[y0:y1+1,x0:x1+1]; m=(a0>=0)&(a1>=0)&(a2>=0)&(zz<sub)
        sub[m]=zz[m]; im[y0:y1+1,x0:x1+1][m]=c[i]*sh[i]
    return Image.fromarray((im*255).astype('uint8')).resize((W//S,H//S),Image.LANCZOS)
def rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
def main(src, out):
    z = zipfile.ZipFile(src); files = {i.filename: z.read(i) for i in z.infolist()}
    root = ET.fromstring(files['3D/3dmodel.model']); cfg = files['Metadata/model_settings.config'].decode(); ps = json.loads(files['Metadata/project_settings.config'])
    pal = [rgb(c) for c in ps['filament_colour']]; mesh, comp = {}, {}
    for o in root.iter(NS + 'object'):
        m = o.find(NS + 'mesh')
        if m is not None: mesh[o.get('id')] = (np.array([[float(v.get(k)) for k in 'xyz'] for v in m.iter(NS + 'vertex')]), np.array([[int(t.get(k)) for k in ('v1', 'v2', 'v3')] for t in m.iter(NS + 'triangle')]))
        else: comp[o.get('id')] = [c.get('objectid') for c in o.iter(NS + 'component')]
    ext = {p.get('id'): int(p.find("metadata[@key='extruder']").get('value')) for p in ET.fromstring(cfg).iter('part')}
    pos = {}
    for i in root.iter(NS + 'item'):
        t = np.array([float(x) for x in i.get('transform').split()]).reshape(4, 3); pos[i.get('objectid')] = t
    plates = re.findall(r'<plate>.*?</plate>', cfg, re.S); print(src.split('/')[-1], len(plates), 'plates; prime tower', ps.get('enable_prime_tower'), ps.get('wipe_tower_x'), ps.get('wipe_tower_y'))
    for n, pl in enumerate(plates, 1):
        objs = []
        for oid in re.findall(r'key="object_id" value="(\d+)"', pl):
            t = pos[oid]; parts = [(mesh[c][0] @ t[:3] + t[3], mesh[c][1]) for c in comp[oid]]; objs.append((parts, [pal[ext[c] - 1] for c in comp[oid]]))
        lo = np.min([v.min(0) for p, _ in objs for v, _ in p], 0); hi = np.max([v.max(0) for p, _ in objs for v, _ in p], 0); off = np.floor(lo[:2] / 324) * 324
        lo2, hi2 = lo[:2] - off, hi[:2] - off; assert (lo2 >= 0).all() and (hi2 <= 270).all(), (lo2, hi2)
        parts_col.clear(); L = []
        for p, c in objs: q = [(v - [*off, 0], f) for v, f in p]; parts_col[id(q)] = c; L.append(q)
        main_im = draw(L, 48, -90, 512, 512, True).convert('RGB'); top = draw(L, 89.9, -90, 512, 512, True).convert('RGB')
        for f, im, s in ((f'plate_{n}', main_im, 512), (f'plate_{n}_small', main_im, 128), (f'plate_no_light_{n}', main_im, 512), (f'top_{n}', top, 512), (f'pick_{n}', top, 512)):
            o = io.BytesIO(); im.resize((s, s), Image.LANCZOS).save(o, 'PNG', optimize=True); files[f'Metadata/{f}.png'] = o.getvalue()
        meta = ''.join(f'<metadata key="{k}" value="Metadata/{f}_{n}.png"/>' for k, f in KEYS)
        cfg = cfg.replace(pl, pl.replace('<model_instance>', meta + '<model_instance>', 1))
    files['Metadata/model_settings.config'] = cfg.encode()
    ct = files['[Content_Types].xml'].decode(); files['[Content_Types].xml'] = (ct if 'Extension="png"' in ct else ct.replace('</Types>', '<Default Extension="png" ContentType="image/png"/></Types>')).encode()
    R = 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail'; B = 'http://schemas.bambulab.com/package/2021/cover-thumbnail-'
    rel = f'<Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="{R}"/><Relationship Target="/Metadata/plate_1.png" Id="rel-4" Type="{B}middle"/><Relationship Target="/Metadata/plate_1_small.png" Id="rel-5" Type="{B}small"/>'
    files['_rels/.rels'] = files['_rels/.rels'].decode().replace('</Relationships>', rel + '</Relationships>').encode()
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as y:
        for k, v in files.items(): y.writestr(k, v)
    for k, v in files.items():
        if k.endswith(('.xml', '.rels', '.model')) or 'model_settings' in k: ET.fromstring(v)
main(*sys.argv[1:3])
