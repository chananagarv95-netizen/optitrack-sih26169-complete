"""Targeted engineering and artifact checks; no hardware qualification."""
from pathlib import Path
import sys,json,hashlib,re,math
import numpy as np
sys.dont_write_bytecode=True
import analyse as a
P=Path(__file__).resolve().parents[1];PROJECT=P.parents[1]
r=json.loads((P/'data/analysis.json').read_text());checks={}
prev=json.loads((P/'data/preservation-baseline.json').read_text())
changed=[n for n,h in prev.items() if not (PROJECT/n).is_file() or hashlib.sha256((PROJECT/n).read_bytes()).hexdigest()!=h]
assert not changed,changed
checks['prior_files_preserved']=len(prev)
names=['ACTUATOR_REQUIREMENTS.md','SERVO_SHORTLIST.md','DARKHORSE_LOAD_ANALYSIS.md','C1_LOAD_ANALYSIS.md','ACTUATOR_INTERFACE.md']
for name in names:assert (P/name).is_file()
for path in P.glob('*.md'):
    text=path.read_text();last=None
    for line in text.splitlines():
        if line.startswith('|'):
            n=len(re.findall(r'(?<!\\)\|',line))
            if last is not None:assert n==last,(path.name,line)
            last=n
        else:last=None
    for link in re.findall(r'\]\(([^)]+)\)',text):
        if not link.startswith(('https://','http://')):
            target=path.parent/link.split('#')[0]
            if target==P/'data/verification.json':continue # Written only after all checks pass.
            assert target.exists(),(path,link)
checks['five_deliverables_and_markdown_tables']='PASS'
assert not [x for x in P.rglob('*') if x.suffix.lower() in ['.stl','.step','.stp','.dxf','.dwg','.f3d','.fcstd']]
checks['no_manufacturing_models']='PASS'
# Analytic cantilever statics and exact reaction balance.
bb=a.old.architecture('A');FT=sum(x['m']*a.G for x in bb if x['stage']=='tilt')
MY=-sum(x['m']*a.G*(x['p'][0]+.049) for x in bb if x['stage']=='tilt')
assert abs(FT-r['baseline']['A']['static']['tilt_F'][2])<1e-12
assert abs(MY-r['baseline']['A']['static']['support']['first_M'][1])<1e-12
checks['independent_cantilever_statics']='PASS'
F,Pm,Ft,Mt=a.wrench(a.old.architecture('C1'),0,[0,0],[0,0])
u=a.support(Ft,Mt,'A');z=a.support(Ft,Mt,'C1',kr=0)
assert np.max(abs(u['first_M']-z['first_M']))<1e-12
for kt in [1.,20.,80.,320.,1280.]:
    for kr in [0.,2000.,20000.,1e6]:
        s=a.support(Ft,Mt,'C1',kr=kr,kt=kt)
        assert np.max(abs(s['servo_F']+s['idler_F']-Ft))<1e-10
        mom=np.cross([-.044,0,0],s['servo_F'])+np.cross([.048,0,0],s['idler_F'])+s['horn_M']
        assert np.max(abs(mom-Mt))<1e-10
checks['support_zero_idler_limit_and_stiffness_sweep_equilibrium']='PASS'
# Independent finite-state random audit detects gross missed torque-envelope extrema.
rng=np.random.default_rng(927);maximum_excess=-1e9
for k in ['A','C1','B']:
    b=a.old.architecture(k)
    for i in range(250):
        t=rng.uniform(-math.pi/3,math.pi/3);v=rng.uniform(-a.V,a.V,2)
        acc=rng.choice([-a.A,a.A],2)
        tau,_=a.dynamics(b,t,v,acc)
        raw=abs(tau)+a.FRICTION[k]+a.CABLE
        maximum_excess=max(maximum_excess,float(np.max(raw-r['baseline'][k]['peak'])))
        assert np.all(raw<=np.array(r['baseline'][k]['peak'])+1e-4)
checks['750_random_states_envelope_audit_max_excess_Nm']=maximum_excess
checks.update(r['checks'])
checks['limitations']='Analytical consistency only. No measured loads, servo performance, thermal result, FEA, bearing-life pass or physical assembly.'
(P/'data/verification.json').write_text(json.dumps(checks,indent=2)+'\n')
print(json.dumps(checks,indent=2))
