import bpy, re, sys, os, math, mathutils
import numpy as np
FBX="/home/claude/lluisv/z-anatomy-sample/Assets/Models/1.0 Models/MuscularSystem100.fbx"
SKIP=re.compile(r'bursa|fascia|septum|sheath|retinaculum|ligament|membrane|synovial|cross section',re.I)
V=lambda *a: np.array(a,float)
# rest joints (left side; right = mirror x)
J=dict(shoulder=V(.19,.03,1.34),elbow=V(.20,.035,1.07),wrist=V(.26,.02,.84),hand=V(.29,.0,.68),
       hip=V(.09,.03,.87),knee=V(.095,.0,.40),ankle=V(.085,.05,.10),toe=V(.09,-.13,.03))
def mir(p): return V(-p[0],p[1],p[2])
BONES={}  # name -> (head, tail, parent)
BONES['pelvis']=(V(0,.03,.90),V(0,.03,1.03),None)
BONES['torso']=(V(0,.03,1.03),V(0,.03,1.55),'pelvis')
for s,m in (('L',lambda p:p),('R',mir)):
    BONES['uarm'+s]=(m(J['shoulder']),m(J['elbow']),'torso')
    BONES['farm'+s]=(m(J['elbow']),m(J['wrist']),'uarm'+s)
    BONES['hand'+s]=(m(J['wrist']),m(J['hand']),'farm'+s)
    BONES['thigh'+s]=(m(J['hip']),m(J['knee']),'pelvis')
    BONES['shin'+s]=(m(J['knee']),m(J['ankle']),'thigh'+s)
    BONES['foot'+s]=(m(J['ankle']),m(J['toe']),'shin'+s)
ORDER=list(BONES)
def seg_t_d(P,a,b):
    ab=b-a; t=((P-a)@ab)/(ab@ab); c=np.clip(t,0,1); d=np.linalg.norm(P-(a+np.outer(c,ab)),axis=1); return t,d
def smooth(x,a,b):
    u=np.clip((x-a)/(b-a),0,1); return u*u*(3-2*u)
ARM_RX=re.compile(r'palmar|biceps|triceps|brachi|deltoid|pronator|supinator|flexor (carpi|digit|poll)|extensor (carpi|digit|poll|indic)|anconeus|palmaris|pollicis|digiti minimi of hand|of hand|lumbrical|interossei|opponens pollicis|coracobrachialis',re.I)
SHOULDER_RX=re.compile(r'pectoralis major|latissimus|teres|supraspinatus|infraspinatus|subscapularis',re.I)
HIP_RX=re.compile(r'gluteus|psoas|iliacus|pectineus|piriformis|gemellus|obturator|quadratus femoris|tensor fasciae|sartorius|gracilis|adductor|rectus femoris',re.I)
def classify(name,P):
    z=P[:,2].mean()
    if SHOULDER_RX.search(name): return 'shoulder'
    if ARM_RX.search(name) and not re.search(r'hallucis|of foot|femoris',name,re.I) and z>0.62: return 'arm'
    if HIP_RX.search(name): return 'hip'
    if z<0.9: return 'leg'
    return 'torso'
def weights(P,side,cls='torso'):
    if not side: names=['pelvis','torso']
    elif cls=='arm': names=['torso']+[n+side for n in ('uarm','farm','hand')]
    elif cls=='shoulder': names=['torso','uarm'+side]
    elif cls in('leg','hip'): names=['pelvis']+[n+side for n in ('thigh','shin','foot')]
    else: names=['pelvis','torso']
    W=np.zeros((len(P),len(names)))
    for i,n in enumerate(names):
        a,b,_=BONES[n]; t,d=seg_t_d(P,a,b)
        w=1.0/(d+0.012)**3
        if n.startswith('uarm'): w*=smooth(t,-0.35,0.2)
        if n.startswith('thigh'): w*=smooth(t,-0.35,0.2)
        W[:,i]=w
    W/=W.sum(1,keepdims=True)
    return names,W
def rot_between(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b
    if c<-0.99999:
        ax=np.cross(a,V(1,0,0)); 
        if np.linalg.norm(ax)<1e-3: ax=np.cross(a,V(0,1,0))
        ax/=np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+2*K@K
    K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def T(p):
    m=np.eye(4); m[:3,3]=p; return m
def R4(r):
    m=np.eye(4); m[:3,:3]=r; return m
def pose_matrices(G,aims):
    """G: 4x4 global transform of rest->final. aims: bone -> target world dir (unit)."""
    M={}
    for n in ORDER:
        h,t,p=BONES[n]; M0=G if p is None else M[p]
        if n in aims:
            hp=(M0@np.append(h,1))[:3]; tp=(M0@np.append(t,1))[:3]
            r=rot_between(tp-hp,np.array(aims[n],float))
            M[n]=T(hp)@R4(r)@T(-hp)@M0
        else: M[n]=M0
    return M
def rotx(d):
    c,s=math.cos(math.radians(d)),math.sin(math.radians(d)); return R4(np.array([[1,0,0],[0,c,-s],[0,s,c]]))
class Body:
    def __init__(s):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=FBX)
        s.objs=[];s.rest=[];s.W=[]
        for o in bpy.data.objects:
            if o.type!='MESH': continue
            if SKIP.search(o.name): o.hide_render=True; continue
            n=len(o.data.vertices); co=np.empty(n*3); o.data.vertices.foreach_get('co',co); co=co.reshape(-1,3)
            mw=np.array(o.matrix_world); P=co@mw[:3,:3].T+mw[:3,3]
            cx=P[:,0].mean(); side='L' if cx>0.03 else 'R' if cx<-0.03 else ''
            names,W=weights(P,side,classify(o.name,P))
            s.objs.append((o,np.linalg.inv(mw),names)); s.rest.append(P); s.W.append(W)
            c=classify(o.name,P); o.color={'arm':(0.9,0.3,0.3,1),'shoulder':(0.9,0.8,0.2,1),'hip':(0.3,0.8,0.3,1),'leg':(0.3,0.5,0.9,1),'torso':(0.62,0.62,0.66,1)}[c] if os.environ.get('CLS') else (0.62,0.62,0.66,1)
    def apply(s,G,aims):
        M=pose_matrices(G,aims)
        for (o,inv,names),P,W in zip(s.objs,s.rest,s.W):
            Ph=np.c_[P,np.ones(len(P))]; out=np.zeros((len(P),3))
            for j,n in enumerate(names):
                out+=W[:,j:j+1]*(Ph@M[n].T)[:,:3]
            loc=out@inv[:3,:3].T+inv[:3,3]
            o.data.vertices.foreach_set('co',loc.ravel()); o.data.update()
        return M
