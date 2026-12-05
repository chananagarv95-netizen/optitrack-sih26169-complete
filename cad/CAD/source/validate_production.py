"""Production STL audit: every file in STL/ is a real production part, valid, printable on 220 x 220, present in the assembly,
and matches its STEP. Writes VALIDATION/production_stl_audit.json."""
from pathlib import Path
import json,hashlib
import numpy as np, trimesh, manifold3d as mf, cadquery as cq
R=Path(__file__).resolve().parents[2];M=json.loads((R/'ASSEMBLY/assembly_manifest.json').read_text())
by={r['id']:r for r in M['parts'] if r['printed']}
def to_mani(m):return mf.Manifold(mf.Mesh(np.asarray(m.vertices,dtype=np.float32),np.asarray(m.faces,dtype=np.uint32)))
rows=[]
for f in sorted((R/'STL').glob('*.stl')):
 pid=f.stem;raw=trimesh.load_mesh(f,process=False);m=trimesh.load_mesh(f,process=True);mm=to_mani(m)
 e=np.sort(m.edges,axis=1);_,cnt=np.unique(e,axis=0,return_counts=True)
 box=mf.Manifold.cube((1000,1000,1000),True)
 re_eval=mm^box                                                            # boolean re-evaluation resolves any self-intersection
 si_ok=abs(re_eval.volume()-m.volume)<1e-4*max(1,m.volume) and re_eval.genus()==mm.genus()
 st=cq.importers.importStep(str(R/'STEP'/(pid+'.step'))).val();bb=st.BoundingBox()
 rec=by.get(pid,{})
 r={'part':pid,'bytes':f.stat().st_size,'triangles':len(raw.faces),'watertight':bool(m.is_watertight),'winding_consistent':bool(m.is_winding_consistent),'is_volume':bool(m.is_volume),
  'volume_mm3':round(float(m.volume),1),'degenerate_faces':int((raw.area_faces<1e-12).sum()),'duplicate_faces':int(len(m.faces)-len(np.unique(np.sort(m.faces,axis=1),axis=0))),
  'open_or_nonmanifold_edges':int((cnt!=2).sum()),'bodies':len(m.split(only_watertight=False)),'manifold3d':str(mm.status()).split('.')[-1],
  'self_intersection_test_pass':bool(si_ok),'extents_mm':[round(v,2) for v in m.extents],'z_min':round(float(m.bounds[0,2]),4),
  'fits_220_bed':bool(m.extents[0]<=220 and m.extents[1]<=220),'units_plausible_mm':bool(1<max(m.extents)<250),
  'in_assembly':bool(rec.get('in_assembly')),'hash_matches_assembly':rec.get('sha256')==hashlib.sha256(f.read_bytes()).hexdigest(),
  'step_volume_rel_err':abs(st.Volume()-m.volume)/st.Volume(),'step_bbox_err_mm':float(np.abs(np.array([[bb.xmin,bb.ymin,bb.zmin],[bb.xmax,bb.ymax,bb.zmax]])-m.bounds).max())}
 r['pass']=all([r['watertight'],r['winding_consistent'],r['is_volume'],r['degenerate_faces']==0,r['duplicate_faces']==0,r['open_or_nonmanifold_edges']==0,r['bodies']==1,
  r['manifold3d']=='NoError',r['self_intersection_test_pass'],abs(r['z_min'])<1e-6,r['fits_220_bed'],r['units_plausible_mm'],r['in_assembly'],r['hash_matches_assembly'],
  r['step_volume_rel_err']<5e-3,r['step_bbox_err_mm']<0.1])
 rows.append(r);print(pid,'PASS' if r['pass'] else 'FAIL',r['extents_mm'])
missing=[p for p in by if not (R/'STL'/(p+'.stl')).exists()];extra=[r['part'] for r in rows if r['part'] not in by]
out={'production_parts_in_assembly':len(by),'stl_files':len(rows),'missing_from_STL':missing,'non_production_files_in_STL':extra,
 'reference_geometry_in_STL':[r['part'] for r in rows if r['part'].startswith(('R_','H_','N_','W_','C'))],'all_pass':all(r['pass'] for r in rows) and not missing and not extra,'parts':rows}
(R/'VALIDATION/production_stl_audit.json').write_text(json.dumps(out,indent=1));print('ALL PASS',out['all_pass'],'missing',missing,'extra',extra)
