"""Independent physics consistency, deliverable and preservation checks."""
from pathlib import Path
import json,math,hashlib,re,sys
from datetime import datetime,timezone
import numpy as np
sys.path.insert(0,str(Path(__file__).parent))
import model as m
R=m.ROOT;P=R.parent.parent
D=json.loads((R/'data/results.json').read_text())
checks={};details={}
def check(name,value):
 checks[name]=bool(value)
 if not value:print('FAIL:',name)

baseline=json.loads((R/'qa/preservation-baseline.json').read_text())
changed=[];metadata=[]
for name,sha in baseline.items():
 p=P/name
 if not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest()!=sha:
  (metadata if p.name=='.DS_Store' else changed).append(name)
check('all_previous_project_content_preserved',not changed)
details['preservation']={'baseline_files':len(baseline),'changed_project_content':changed,'finder_metadata_differences':metadata}

required=[P/'Phase2-Architecture'/f for f in ['calculations/architecture_comparison.md','calculations/torque_analysis.md','calculations/inertia_analysis.md','calculations/sensitivity_analysis.md','calculations/assumptions.md','comparisons/A-vs-C.md','comparisons/B-benchmark.md','comparisons/architecture_matrix.md','decision/architecture_selection.md']]
check('nine_requested_documents_exist',all(p.is_file() and p.stat().st_size>1000 for p in required))
check('three_concept_sheets_png_svg_exist',all((R/f'sheets/{k}-engineering-sheet.{ext}').is_file() for k in ['A','C1','B'] for ext in ['png','svg']))
check('no_manufacturing_files_created',not any(p.suffix.lower() in ['.stl','.step','.stp','.3mf'] for p in R.rglob('*')))
missing=[]
for doc in required+[R/'README.md']:
 for link in re.findall(r'\]\(([^)]+)\)',doc.read_text()):
  if '://' not in link:
   p=(doc.parent/link.strip('<>')).resolve()
   if not p.exists() and p!=R/'qa/verification.json':missing.append(str(p))
check('local_links_resolve',not missing);details['missing_links']=missing

reference=m.architecture('A')
selected=lambda b:[x for x in b if x['name']=='phone' or x['name'].startswith('cradle') or x['name'].startswith('common')]
check('identical_phone_cradle_and_cable_in_all_architectures',all(selected(m.architecture(k))==selected(reference) for k in D['architectures']))
motors=[next(b for b in m.architecture(k) if b['name']=='tilt servo') for k in D['architectures']]
check('identical_servo_mass_dimensions_and_centroidal_tensor',all((b['m'],b['d'],b['I'])==(motors[0]['m'],motors[0]['d'],motors[0]['I']) for b in motors))
pl=m.payload();cg=sum(b['m']*np.array(b['p']) for b in pl)/sum(b['m'] for b in pl)
check('common_payload_275g_and_3mm_imbalance',math.isclose(sum(b['m'] for b in pl),.275) and np.allclose(cg,[0,.003,0]))
check('saved_body_definitions_match_current_source',all(D['architectures'][k]['bodies']==m.architecture(k) for k in D['architectures']))

rng=np.random.default_rng(9272026);maxerr=0;maxenergy=0;maxpot=0;minEig=1;eqerr=0
for k in D['architectures']:
 b=m.architecture(k)
 for _ in range(12):
  q=rng.uniform(-np.pi/3,np.pi/3);v=rng.uniform(-m.SPEED,m.SPEED,2);a=rng.uniform(-m.ALPHA,m.ALPHA,2)
  tq,C=m.demand(b,q,v,a,reflected=0)
  F,Pm,Ft,Mt=m.wrench(b,q,v,a)
  maxerr=max(maxerr,float(np.max(np.abs(tq-[Pm[2],Mt[0]]))))
  M=m.mass_matrix(b,q);minEig=min(minEig,float(np.min(np.linalg.eigvalsh(M))))
  h=1e-5;Md=(m.mass_matrix(b,q+h)-m.mass_matrix(b,q-h))/(2*h)*v[1]
  maxenergy=max(maxenergy,abs(float(v@(C-.5*Md@v))))
  potential=lambda x:sum(bb['m']*m.G*(m.rot(x)@bb['p'])[2] for bb in b if bb['stage']=='tilt')
  maxpot=max(maxpot,abs((potential(q+h)-potential(q-h))/(2*h)-m.gravity(b,q)[1]))
  fl,fr=m.split_tilt(Ft,Mt,left=-.048 if k=='B' else -.044)
  moment=np.cross([-.048 if k=='B' else -.044,0,0],fl)+np.cross([.048,0,0],fr)
  eqerr=max(eqerr,float(np.max(np.abs(fl+fr-Ft))),float(np.max(np.abs(moment[1:]-Mt[1:]))))
check('Newton_Euler_agrees_with_Lagrange',maxerr<1e-7)
check('Coriolis_energy_identity',maxenergy<1e-8)
check('gravity_matches_potential_energy_gradient',maxpot<1e-8)
check('mass_matrices_positive_definite',minEig>0)
check('ideal_support_force_moment_equilibrium',eqerr<1e-10)
details['physics']={'random_poses_per_architecture':12,'architectures':5,'max_torque_difference_Nm':maxerr,'max_energy_identity_residual':maxenergy,'max_gravity_gradient_error_Nm':maxpot,'minimum_mass_matrix_eigenvalue':minEig,'max_support_equilibrium_error':eqerr}

check('positive_support_springs_and_deflections',all(d['force_3N']['translation_mm']>0 and d['moment_0p15Nm']['rotation_deg']>0 for d in D['compliance'].values()))
check('reported_motor_radius_matches_geometry',math.isclose(abs(motors[0]['p'][0]-m.PAN_X),D['packaging']['A_C_servo_radius_m']))
sweep=D['packaging']['pan_radius_sweep']
check('40mm_motor_radius_not_falsely_credited_as_minimum',sweep[1]['neutral_pan_I']<sweep[0]['neutral_pan_I'])
check('bare_phone_inertia_uses_cuboid_geometry',math.isclose(pl[0]['I'][0],.220*(.009**2+.160**2)/12))

# Drive screen and stiffness conclusions must remain visible, not buried in data.
td=(P/'Phase2-Architecture/calculations/torque_analysis.md').read_text()
check('continuous_and_stiffness_limits_explicit','does not meet the earlier 0.15°' in td and 'not a recommended thermal duty cycle' in td)
check('assumptions_label_every_document',all('ASSUMED' in p.read_text() for p in required))
check('balanced_markdown_emphasis',all(line.count('**')%2==0 for p in required for line in p.read_text().splitlines()))
check('sensitivity_csv_files_present',all((R/f'data/{n}.csv').exists() for n in D['sensitivity']))
visual=R/'qa/visual-review.json'
check('visual_review_recorded',visual.exists() and json.loads(visual.read_text()).get('status')=='PASS')
record={'status':'PASS' if all(checks.values()) else 'FAIL','completed_at_utc':datetime.now(timezone.utc).isoformat(),'checks':checks,'details':details,'hardware_tested':False,'ratings_measured':False,'scope':'Arithmetic, independent dynamics consistency, deliverables and preservation. Does not certify physical performance, full clearance, stiffness, actuator suitability or life.'}
(R/'qa/verification.json').write_text(json.dumps(record,indent=2)+'\n')
print(json.dumps(record,indent=2))
if not all(checks.values()):raise SystemExit(1)
