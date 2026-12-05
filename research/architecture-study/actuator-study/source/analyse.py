"""Actuator-driven concept study. SI units; no manufacturing geometry.
Imports the preserved Phase 2B body model, but not its hypothetical servo curve.
All support stiffnesses, internal bearing locations, mass distributions and cable
wrenches remain assumptions. Manufacturer envelopes are entered in candidates.
"""
from pathlib import Path
import sys, json, math, copy, itertools
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT.parent/'phase2b/source'))
import model as old
G=old.G; A=old.ALPHA; V=old.SPEED; PX=old.PAN_X
FRICTION={'A':np.array([.010,.005]),'C1':np.array([.011,.006]),'B':np.array([.015,.008])}
CABLE=np.array([.030,.020]); REFLECTED=.000025

def dynamics(b,t,v,a,px=PX):
    M=old.mass_matrix(b,t,pan_x=px);h=1e-5
    D=(old.mass_matrix(b,t+h,pan_x=px)-old.mass_matrix(b,t-h,pan_x=px))/(2*h)
    wp,wt=v; C=np.array([D[0,0]*wp*wt+D[0,1]*wt*wt,-.5*D[0,0]*wp*wp])
    return M@a+C+old.gravity(b,t),C

def wrench(b,t,v,a,px=PX):
    # Move pan origin without altering the common tilt origin/body geometry.
    prior=old.PAN_X
    old.PAN_X=px
    try:return old.wrench(b,t,v,a)
    finally:old.PAN_X=prior

def support(F,M,k='A',kr=20000,kt=80,left=-.044,right=.048,misalign=0,setback=.005):
    """Rigid cradle on elastic supports. Same compliance in Y and Z.
    misalign is unloaded idler seat displacement in +Z (m).
    H is moment at the horn; M1 is moment at assumed first bearing 5mm behind it.
    Applied wrench and calculated reactions have the required-support sign.
    """
    kl=50000.; stations=[(left,kl,kt)]
    if k=='C1':stations.append((right,kr,0))
    if k=='B':stations=[(-.048,50000.,0),(.048,50000.,0)]
    K=sum((np.array([[r,r*x],[r*x,r*x*x+s]]) for x,r,s in stations),start=np.zeros((2,2)))
    Fl=np.array([F[0],0.,0.]);Fr=np.zeros(3);H=np.array([M[0],0.,0.]);u=[]
    for axis,Q,sign in [(1,M[2],1),(2,-M[1],-1)]:
        delta=misalign if axis==2 and k=='C1' else 0.
        rhs=np.array([F[axis],Q])+np.array([kr*delta,kr*right*delta])
        y=np.linalg.solve(K,rhs);u.append(y)
        x,r,s=stations[0];Fl[axis]=r*(y[0]+x*y[1])
        if len(stations)>1:
            x,r,s=stations[1];Fr[axis]=r*(y[0]+x*y[1]-delta)
        H[2 if axis==1 else 1]=sign*stations[0][2]*y[1]
    M1=H+np.cross([setback,0,0],Fl)
    R2=np.array([0,-M1[2]/.012,M1[1]/.012]);R1=Fl-R2
    return dict(servo_F=Fl,idler_F=Fr,horn_M=H,first_M=M1,
                internal_front=R1,internal_rear=R2,displacement_yz=np.array(u))

def group(b):
    n=b['name']
    if n=='phone':return 'phone'
    if n.startswith('cradle'):return 'cradle'
    if 'USB' in n:return 'USB moving mass'
    if n=='tilt servo':return 'tilt servo case'
    if b['stage']=='tilt':return 'tilt horn and stubs'
    return 'pan frame and mounts'

def properties(F,M,axis):
    radial=[1,2] if axis=='tilt' else [0,1]
    axial=0 if axis=='tilt' else 2
    return np.array([np.linalg.norm(F[radial]),abs(F[axial]),np.linalg.norm(M[radial])])

def cable_increments(k,kr=20000,kt=80,setback=.005):
    # Independent norm bounds: |Fcable|<=0.5N, tilt bending couple<=.02Nm.
    # Due to transverse isotropy each output has the same scalar transfer map.
    sf=support(np.array([0.,0.,1.]),np.zeros(3),k,kr,kt,setback=setback)
    sm=support(np.zeros(3),np.array([0.,-1.,0.]),k,kr,kt,setback=setback)
    out={}
    for name in ['servo_F','idler_F','first_M','internal_front','internal_rear','horn_M']:
        j=1 if 'M' in name else 2
        out[name]=.5*abs(sf[name][j])+.02*abs(sm[name][j])
    return out

def evaluate(b,k,px=PX,structural=True,setback=.005):
    allow=FRICTION[k]+CABLE
    out=dict(mass_kg=sum(x['m'] for x in b),tilt_mass_kg=sum(x['m'] for x in b if x['stage']=='tilt'),
             neutral_I=old.mass_matrix(b,0,pan_x=px).diagonal(),max_I=np.zeros(2),
             accel=np.zeros(2),coupling=np.zeros(2),dynamic=np.zeros(2),peak=np.zeros(2),peak_state=[None,None],
             gravity=np.zeros(2),static=None,shaft=np.zeros(3),pan_shaft=np.zeros(3),
             servo_radial=0.,idler_radial=0.,horn_bending=0.,internal_front=0.,internal_rear=0.,
             pan_internal_front=0.,pan_internal_rear=0.,pan_external_upper=0.,pan_external_lower=0.,
             left_print_force=np.zeros(3),left_print_moment=np.zeros(3),idler_root_force=np.zeros(3),idler_root_moment=np.zeros(3))
    states=[]
    for deg in range(-60,61,2):
        t=math.radians(deg);M=old.mass_matrix(b,t,pan_x=px)
        D=(old.mass_matrix(b,t+1e-5,pan_x=px)-old.mass_matrix(b,t-1e-5,pan_x=px))/(2e-5)
        grav=old.gravity(b,t)
        out['max_I']=np.maximum(out['max_I'],M.diagonal())
        out['accel']=np.maximum(out['accel'],np.abs(M)@np.array([A,A]))
        out['gravity']=np.maximum(out['gravity'],np.abs(grav))
        for wp,wt in itertools.product([-V,0,V],repeat=2):
            C=np.array([D[0,0]*wp*wt+D[0,1]*wt*wt,-.5*D[0,0]*wp*wp])
            out['coupling']=np.maximum(out['coupling'],abs(C))
            for ap,at in itertools.product([-A,A],repeat=2):
                dyn=M@np.array([ap,at])+C
                out['dynamic']=np.maximum(out['dynamic'],abs(dyn))
                raw=np.abs(dyn+grav)+allow
                for j in range(2):
                    if raw[j]>out['peak'][j]:out['peak_state'][j]=[deg,wp,wt,ap,at]
                out['peak']=np.maximum(out['peak'],raw)
                if not structural:continue
                F,P,Ft,Mt=wrench(b,t,[wp,wt],[ap,at],px)
                ss=support(Ft,Mt,k,setback=setback)
                if k!='B':
                    upper=[x for x in b if x['name'] in ['tilt servo','servo saddle','left cheek','distributed frame fasteners']]
                    Fl,Pleft,_,_=wrench(upper,t,[wp,wt],[ap,at],px)
                    root=np.array([-.055,0,-.112]);panO=np.array([px,0,-.112])
                    Ml=Pleft+np.cross(panO-root,Fl)+np.cross(np.array([-.044,0,0])-root,ss['servo_F'])+ss['horn_M']
                    Fl+=ss['servo_F']
                    out['left_print_force']=np.maximum(out['left_print_force'],abs(Fl))
                    out['left_print_moment']=np.maximum(out['left_print_moment'],abs(Ml))
                    if k=='C1':
                        rightb=[x for x in b if x['name'] in ['idler outrigger','idler bearing']]
                        Fr,Pr,_,_=wrench(rightb,t,[wp,wt],[ap,at],px)
                        rroot=np.array([.055,0,-.112])
                        Mr=Pr+np.cross(panO-rroot,Fr)+np.cross(np.array([.048,0,0])-rroot,ss['idler_F'])
                        Fr+=ss['idler_F']
                        out['idler_root_force']=np.maximum(out['idler_root_force'],abs(Fr))
                        out['idler_root_moment']=np.maximum(out['idler_root_moment'],abs(Mr))
                out['shaft']=np.maximum(out['shaft'],properties(ss['servo_F'],ss['first_M'],'tilt'))
                out['servo_radial']=max(out['servo_radial'],np.linalg.norm(ss['servo_F'][1:]))
                out['horn_bending']=max(out['horn_bending'],np.linalg.norm(ss['horn_M'][1:]))
                out['idler_radial']=max(out['idler_radial'],np.linalg.norm(ss['idler_F'][1:]))
                for name in ['internal_front','internal_rear']:out[name]=max(out[name],np.linalg.norm(ss[name][1:]))
                # Pan moment transported from deck to first internal bearing 9mm below deck.
                P1=P+np.cross([0,0,.009],F)
                out['pan_shaft']=np.maximum(out['pan_shaft'],properties(F,P1,'pan'))
                R2=np.array([-P1[1]/.012,P1[0]/.012,0]);R1=F-R2
                for name,R in [('pan_internal_front',R1),('pan_internal_rear',R2)]:out[name]=max(out[name],np.linalg.norm(R[:2]))
                # B independent pan pair, upper z=-4mm and lower z=-26mm from deck.
                Pu=P+np.cross([0,0,.004],F)
                lower=np.array([-Pu[1]/.022,Pu[0]/.022,0]);upper=F-lower
                out['pan_external_upper']=max(out['pan_external_upper'],np.linalg.norm(upper[:2]))
                out['pan_external_lower']=max(out['pan_external_lower'],np.linalg.norm(lower[:2]))
    F,P,Ft,Mt=wrench(b,0,[0,0],[0,0],px)
    out['static']={'pan_F':F,'pan_M_first':P+np.cross([0,0,.009],F),'tilt_F':Ft,'tilt_M_origin':Mt,'support':support(Ft,Mt,k,setback=setback)}
    samples=[]
    for ph in np.linspace(0,2*np.pi,721,endpoint=False):
        tau,_=dynamics(b,math.radians(20)*math.cos(ph),np.deg2rad([300*math.cos(ph),-200*math.sin(ph)]),np.deg2rad([-3000*math.sin(ph),-2000*math.cos(ph)]),px)
        samples.append(abs(tau)+allow)
    out['rms']=np.sqrt(np.mean(np.array(samples)**2,axis=0))
    # Symmetric cycle also drives tilt to full velocity/acceleration, bounded at +/-30deg.
    full=[]
    for ph in np.linspace(0,2*np.pi,721,endpoint=False):
        tau,_=dynamics(b,math.radians(30)*math.cos(ph),np.deg2rad([300*math.cos(ph),-300*math.sin(ph)]),np.deg2rad([-3000*math.sin(ph),-3000*math.cos(ph)]),px)
        full.append(abs(tau)+allow)
    out['full_rms']=np.sqrt(np.mean(np.array(full)**2,axis=0))
    out['hold']=CABLE+out['gravity']
    if structural:
        ci=cable_increments(k,setback=setback)
        out['shaft_with_cable']=out['shaft']+np.array([ci['servo_F'],.5,ci['first_M']])
        out['idler_with_cable']=out['idler_radial']+ci['idler_F']
        out['horn_bending_with_cable']=out['horn_bending']+ci['horn_M']
        out['internal_front_with_cable']=out['internal_front']+ci['internal_front']
        out['internal_rear_with_cable']=out['internal_rear']+ci['internal_rear']
        out['pan_shaft_with_cable']=out['pan_shaft']+np.array([.5,.5,.010+.009*.5])
        out['pan_internal_front_with_cable']=out['pan_internal_front']+.5+(.010+.009*.5)/.012
        out['pan_internal_rear_with_cable']=out['pan_internal_rear']+(.010+.009*.5)/.012
        out['B_pan_upper_with_cable']=out['pan_external_upper']+.5+(.010+.004*.5)/.022
        out['B_pan_lower_with_cable']=out['pan_external_lower']+(.010+.004*.5)/.022
    return out

# Body dimensions ordered shaft-X, transverse-Y, length-Z. Published envelope
# numbers; uniform density, offsets, horn stack and shoe changes remain ASSUMED.
CANDIDATES={
 'D954SW':dict(m=.066,d=[.037,.020,.040],stack=.009,z=-.010,shoe=.010),
 'XC430-W150':dict(m=.065,d=[.034,.0285,.0465],stack=.004,z=-.010,shoe=.010),
 'XM430-W210':dict(m=.082,d=[.034,.0285,.0465],stack=.004,z=-.010,shoe=.010),
 'ST3215-HS-68g-envelope':dict(m=.068,d=[.035,.02472,.04522],stack=.005,z=-.010,shoe=.010),
}

def candidate(k,name):
    b=old.architecture(k);c=CANDIDATES[name]
    p=[-.044-c['stack']-c['d'][0]/2,0,c['z']]
    for i,x in enumerate(b):
        if x['name']=='tilt servo':b[i]=old.box(x['name'],c['m'],c['d'],p)
        if x['name']=='servo saddle':b[i]=old.box(x['name'],c['shoe'],[c['d'][0]+.006,c['d'][1]+.010,.008],[p[0],0,p[2]-c['d'][2]/2-.004])
    return b

def decomposition(b):
    sets={n:[x for x in b if group(x)==n] for n in sorted(set(map(group,b)))}
    result={}
    # Signed moments about the actual Phase2B modeled first support planes.
    for name,bb in sets.items():
        cases={}
        for label,t,v,a in [('static',0,[0,0],[0,0]),('positive_accel_at_zero',0,[0,0],[A,A]),('reversal_at_speed',0,[V,V],[-A,-A])]:
            F,P,Ft,Mt=wrench(bb,t,v,a)
            cases[label]={'pan_F':F,'pan_M':P+np.cross([0,0,.009],F),'tilt_F':Ft,'tilt_M':Mt+np.cross([.049,0,0],Ft)}
        result[name]=cases
    return result

def jsonable(x):
    if isinstance(x,np.ndarray):return x.tolist()
    if isinstance(x,np.generic):return x.item()
    if isinstance(x,dict):return {k:jsonable(v) for k,v in x.items()}
    if isinstance(x,(list,tuple)):return [jsonable(v) for v in x]
    return x

def main():
    data={'status':'PRELIMINARY ENGINEERING ESTIMATE; no hardware selection','baseline':{},'candidates':{},'idler_stiffness':[],'optimizations':{}}
    for k in ['A','C1','B']:
        data['baseline'][k]=evaluate(old.architecture(k),k)
        print('baseline',k,flush=True)
    data['decomposition']=decomposition(old.architecture('A'))
    for name in CANDIDATES:
        data['candidates'][name]={}
        for k in ['A','C1']:
            bb=candidate(k,name);ee=evaluate(bb,k,setback=CANDIDATES[name]['stack']+.001)
            s=next(x for x in bb if x['name']=='tilt servo')
            ee.update(servo_body=s,servo_radius_mm=1000*abs(s['p'][0]-PX),bodies=bb,assumed_first_bearing_setback_mm=1000*(CANDIDATES[name]['stack']+.001))
            data['candidates'][name][k]=ee
        print('candidate',name,flush=True)
    F,P,Ft,Mt=wrench(old.architecture('C1'),0,[0,0],[0,0])
    # Compare C1's very same load with idler absent: isolates load-path benefit.
    data['same_load_A_support']=support(Ft,Mt,'A')
    for kr in [0,2000,5000,20000,100000,1000000]:
        ss=support(Ft,Mt,'C1',kr=kr)
        zero=support(np.zeros(3),np.zeros(3),'C1',kr=kr,misalign=.0001)
        data['idler_stiffness'].append(dict(kr_N_m=kr,static=ss,misalign_0p1mm=zero))
    data['servo_rock_stiffness']=[dict(kt_Nm_rad=kt,static=support(Ft,Mt,'C1',kt=kt)) for kt in [20,80,320,1280]]
    # Controlled individual optimizations on realistic D954SW envelope.
    base=candidate('A','D954SW'); trials={'reference':(copy.deepcopy(base),PX)}
    bb=copy.deepcopy(base)
    for x in bb:
        if x['name'] in ['tilt servo','servo saddle']:x['p'][0]+=.003
    trials['shorter_horn_stack_9_to_6mm']=(bb,PX)
    bb=copy.deepcopy(base)
    for x in bb:
        if x['name']=='phone' or x['name'].startswith('cradle'):x['p'][1]-=.003
    trials['balance_payload_3_to_0mm']=(bb,PX)
    bb=copy.deepcopy(base)
    for x in bb:
        if x['name'] in ['left cheek','bridge','servo saddle']:
            x['m']*=.75;x['I']=[q*.75 for q in x['I']]
    trials['printed_mass_minus25percent']=(bb,PX)
    bb=copy.deepcopy(base); fixed=[x for x in bb if x['name']!='pan horn']
    xp=sum(x['m']*x['p'][0] for x in fixed)/sum(x['m'] for x in fixed)
    for x in bb:
        if x['name']=='pan horn':x['p'][0]=xp
    trials['pan_axis_at_whole_head_COM_x']=(bb,xp)
    bb=copy.deepcopy(base)
    for x in bb:
        if x['name'] in ['tilt servo','servo saddle']:x['p'][0]+=.010
    trials['inward_10mm_geometrically_infeasible_direct_drive']=(bb,PX)
    for name,(bb,px) in trials.items():
        data['optimizations'][name]=evaluate(bb,'A',px,structural=False)
        data['optimizations'][name]['pan_x_mm']=px*1000
    data['bearing_spacing']=[dict(spacing_mm=s,static_front_N=2.81547+.13572135/(s/1000),static_rear_N=.13572135/(s/1000)) for s in [8,12,16]]
    # Meaningful model verification, independent from document formatting.
    checks={}; err=0.
    for k in ['A','C1','B']:
        bb=old.architecture(k)
        for t in np.deg2rad([-60,-17,0,31,60]):
            v=np.array([2.3,-4.1]);a=np.array([31.,-48.])
            tq,_=dynamics(bb,t,v,a);F,P,Ft,Mt=wrench(bb,t,v,a)
            err=max(err,float(np.max(abs(tq-(np.array([P[2],Mt[0]])+REFLECTED*a)))))
            ss=support(Ft,Mt,k)
            l=-.048 if k=='B' else -.044
            residual=Mt-(np.cross([l,0,0],ss['servo_F'])+np.cross([.048,0,0],ss['idler_F'])+ss['horn_M'])
            assert np.max(abs(residual))<1e-10
            assert np.max(abs(Ft-ss['servo_F']-ss['idler_F']))<1e-10
    assert err<1e-8
    checks.update(newton_euler_vs_lagrange_max_error_Nm=err,support_force_and_moment_equilibrium='PASS')
    prior=json.loads((ROOT.parent/'phase2b/data/results.json').read_text())
    for k in ['A','C1','B']:
        assert np.max(abs(data['baseline'][k]['peak']-prior['architectures'][k]['maxima']['torque']))<1e-10
    checks['preserved_phase2b_torque_reproduction']='PASS'
    data['checks']=checks
    (ROOT/'data/analysis.json').write_text(json.dumps(jsonable(data),indent=2)+'\n')
    print(checks,flush=True)
if __name__=='__main__':main()
