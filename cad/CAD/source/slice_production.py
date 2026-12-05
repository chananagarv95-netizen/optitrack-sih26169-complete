"""PRODUCTION export (REV-B strategy, unchanged profiles). Slice every production STL with PrusaSlicer CLI, record time/filament/support/mesh stats, and build one
PrusaSlicer 3MF project per build plate (each re-sliced from the 3MF to prove it is valid).
Usage: SLICER_BIN=/path/to/PrusaSlicer python slice_release.py"""
from pathlib import Path
import json,os,re,subprocess,tempfile,math
R=Path(__file__).resolve().parents[2];BIN=os.environ['SLICER_BIN'];TMP=Path(tempfile.mkdtemp())
COMMON="""printer_technology = FFF
bed_shape = 0x0,220x0,220x220,0x220
max_print_height = 250
gcode_flavor = marlin2
machine_limits_usage = time_estimate_only
machine_max_acceleration_extruding = 1000,1000
machine_max_acceleration_retracting = 1000,1000
machine_max_acceleration_travel = 1000,1000
machine_max_acceleration_x = 1000,1000
machine_max_acceleration_y = 1000,1000
machine_max_feedrate_x = 300,300
machine_max_feedrate_y = 300,300
machine_max_feedrate_z = 10,10
default_acceleration = 1000
nozzle_diameter = 0.4
filament_diameter = 1.75
filament_density = 1.27
filament_type = PETG
temperature = 240
first_layer_temperature = 240
bed_temperature = 80
first_layer_bed_temperature = 80
cooling = 1
min_fan_speed = 30
max_fan_speed = 50
layer_height = 0.2
first_layer_height = 0.2
fill_pattern = gyroid
support_material_auto = 1
support_material_threshold = 45
support_material_contact_distance = 0.2
support_material_buildplate_only = 0
skirts = 1
skirt_distance = 4
perimeter_speed = 45
external_perimeter_speed = 30
small_perimeter_speed = 25
infill_speed = 70
solid_infill_speed = 50
top_solid_infill_speed = 30
support_material_speed = 50
bridge_speed = 25
gap_fill_speed = 30
travel_speed = 150
first_layer_speed = 20
max_volumetric_speed = 9
retract_length = 1
retract_speed = 35
extrusion_width = 0.45
"""
PROFILES={
 'STRUCTURAL':COMMON+"perimeters = 5\ntop_solid_layers = 5\nbottom_solid_layers = 5\nfill_density = 40%\nsupport_material = 1\nbrim_width = 0\n",
 'STRUCTURAL_BRIM':COMMON+"perimeters = 5\ntop_solid_layers = 5\nbottom_solid_layers = 5\nfill_density = 40%\nsupport_material = 1\nbrim_width = 6\n",
 'INTERFACE_SOLID':COMMON.replace('fill_pattern = gyroid','fill_pattern = rectilinear')+"perimeters = 6\ntop_solid_layers = 6\nbottom_solid_layers = 6\nfill_density = 100%\nsupport_material = 1\nbrim_width = 0\n"}
(R/'3MF/profiles').mkdir(parents=True,exist_ok=True)
for k,v in PROFILES.items():(R/'3MF/profiles'/f'{k}_PETG_0.4n_0.2mm.ini').write_text(v)
ini=lambda k:str(R/'3MF/profiles'/f'{k}_PETG_0.4n_0.2mm.ini')
PART_PROFILE={'01_BASE':'STRUCTURAL','02_PAN_DECK':'STRUCTURAL','03_TILT_CARRIER':'STRUCTURAL','04_TILT_SERVO_UPRIGHT':'STRUCTURAL',
 '05_PASSIVE_UPRIGHT':'STRUCTURAL_BRIM','06_BUSHING_CARTRIDGE':'INTERFACE_SOLID','07_TRUNNION':'INTERFACE_SOLID','08A_HORN_ADAPTER_PAN':'INTERFACE_SOLID',
 '08B_HORN_ADAPTER_TILT':'INTERFACE_SOLID','09_CLAMP_ADAPTER':'INTERFACE_SOLID','10_CLAMP_BACKING_PLATE':'INTERFACE_SOLID','11_LASER_MOUNT':'STRUCTURAL','12_CLAMP_ANTIROTATION_SHIM':'INTERFACE_SOLID'}
def run(args):return subprocess.run([BIN,*args],capture_output=True,text=True,timeout=900)
BED=220.0;EDGE=1.0                                   # extrusion centrelines must stay >= 1 mm inside the declared 0..220 bed
def extrusion_bounds(txt):
 """XY extent of every extruding move in a G-code file (G90 absolute XY; relative or absolute E)."""
 x=y=None;e_abs=False;e_last=0.0;xs=[];ys=[];typ='';worst={}
 for line in txt.splitlines():
  if line.startswith(';TYPE:'):typ=line[6:].strip();continue
  if line.startswith('M82'):e_abs=True
  elif line.startswith('M83'):e_abs=False
  if not line.startswith(('G1','G0')):continue
  w=dict((t[0],float(t[1:])) for t in line.split(';')[0].split()[1:] if t[0] in 'XYZEF' and len(t)>1)
  nx,ny=w.get('X',x),w.get('Y',y)
  ext=False
  if 'E' in w:
   de=w['E']-e_last if e_abs else w['E'];e_last=w['E'] if e_abs else e_last
   ext=de>0 and ('X' in w or 'Y' in w) and line.startswith('G1')
  if ext and x is not None:
   for px,py in ((x,y),(nx,ny)):
    xs.append(px);ys.append(py)
    for k,v in (('xmin',px),('ymin',py)):
     if k not in worst or v<worst[k][0]:worst[k]=(v,typ)
    for k,v in (('xmax',px),('ymax',py)):
     if k not in worst or v>worst[k][0]:worst[k]=(v,typ)
  x,y=nx,ny
 if not xs:return None
 b={'x':[round(min(xs),3),round(max(xs),3)],'y':[round(min(ys),3),round(max(ys),3)],'extreme_feature':{k:v[1] for k,v in worst.items()}}
 b['inside_bed']=bool(min(xs)>=EDGE and min(ys)>=EDGE and max(xs)<=BED-EDGE and max(ys)<=BED-EDGE);return b
def slice_one(stl,prof):
 g=TMP/(stl.stem+'.gcode');g.unlink(missing_ok=True)
 r=run(['--load',ini(prof),'--export-gcode','--center','110,110','--output',str(g),str(stl)])
 txt=g.read_text() if g.exists() else ''
 grab=lambda pat:(m.group(1).strip() if (m:=re.search(pat,txt)) else None)
 info=run(['--info',str(stl)]).stdout
 return {'profile':prof,'ok':g.exists(),'stderr_tail':r.stderr[-300:] if not g.exists() else '','extrusion_bounds':extrusion_bounds(txt),
  'time':grab(r'estimated printing time \(normal mode\) = (.*)'),'filament_g':float(grab(r'filament used \[g\] = ([\d.]+)') or 'nan'),
  'support_blocks':txt.count(';TYPE:Support material'),
  'has_support':';TYPE:Support material' in txt,'prusaslicer_info':info.strip()}
res={}
for stl in sorted((R/'STL').glob('*.stl')):res[stl.stem]=slice_one(stl,PART_PROFILE[stl.stem])
for k,v in res.items():                                   # support share: same profile with support disabled
 if v['has_support']:
  nos=TMP/(v['profile']+'_nosup.ini');nos.write_text(PROFILES[v['profile']].replace('support_material = 1','support_material = 0').replace('support_material_auto = 1','support_material_auto = 0'))
  stl=R/'STL'/(k+'.stl') if (R/'STL'/(k+'.stl')).exists() else R/'STL/FIT_COUPONS'/(k+'.stl')
  g=TMP/(k+'_nos.gcode');run(['--load',str(nos),'--export-gcode','--center','110,110','--output',str(g),str(stl)])
  v['support_g']=round(v['filament_g']-float(re.search(r'filament used \[g\] = ([\d.]+)',g.read_text()).group(1)),2)
PLATES=[('PROD_PLATE_1_INTERFACE_PARTS_100pct','INTERFACE_SOLID',['06_BUSHING_CARTRIDGE','07_TRUNNION','08A_HORN_ADAPTER_PAN','08B_HORN_ADAPTER_TILT','09_CLAMP_ADAPTER','10_CLAMP_BACKING_PLATE','12_CLAMP_ANTIROTATION_SHIM']),
 ('PROD_PLATE_2_CARRIER_UPRIGHT_LASER','STRUCTURAL',['03_TILT_CARRIER','04_TILT_SERVO_UPRIGHT','11_LASER_MOUNT']),
 ('PROD_PLATE_3_PASSIVE_UPRIGHT','STRUCTURAL_BRIM',['05_PASSIVE_UPRIGHT']),
 ('PROD_PLATE_4_PAN_DECK','STRUCTURAL',['02_PAN_DECK']),('PROD_PLATE_5_BASE','STRUCTURAL',['01_BASE'])]
import trimesh,zipfile
def pack(items,name,bed=220.0,gap=8.0,margin=14.0):   # REV-B packing (margin 14 >= skirt 4 + line 0.45 + brim 6 + 3.5)
 ms=[(i,trimesh.load_mesh(R/'STL'/(i+'.stl'))) for i in items];ms.sort(key=lambda t:-t[1].extents[1])
 x=y=margin;row=0;paths=[]
 for i,m in ms:
  if m.extents[0]>bed-2*margin and m.extents[1]<=bed-2*margin:m.apply_transform(trimesh.transformations.rotation_matrix(math.pi/2,(0,0,1)))
  w,d=m.extents[0],m.extents[1]
  if x+w>bed-margin:x=margin;y+=row+gap;row=0
  assert y+d<=bed-margin and x+w<=bed-margin,(name,i,'does not fit on the bed')
  m.apply_translation((x-m.bounds[0,0],y-m.bounds[0,1],-m.bounds[0,2]));x+=w+gap;row=max(row,d)
  f=TMP/f'{name}__{Path(i).name}.stl';m.export(f);paths.append(str(f))
 return paths
def centred(i,name):
 m=trimesh.load_mesh(R/'STL'/(i+'.stl'));m.apply_translation((110-m.bounds[:,0].mean(),110-m.bounds[:,1].mean(),-m.bounds[0,2]))
 f=TMP/f'{name}.stl';m.export(f);return [str(f)]
def make_3mf(name,prof,items,files,out):
 out.parent.mkdir(parents=True,exist_ok=True);out.unlink(missing_ok=True)
 r=run(['--load',ini(prof),'--dont-arrange','--merge','--export-3mf','--output',str(out),*files])
 with zipfile.ZipFile(out) as z:has_cfg='Metadata/Slic3r_PE.config' in z.namelist();objs=sum(1 for n in z.namelist() if n.endswith('.model'))
 if not has_cfg:
  with zipfile.ZipFile(out,'a',zipfile.ZIP_DEFLATED) as z:z.writestr('Metadata/Slic3r_PE.config','; generated for Design 2 PRODUCTION by slice_production.py\n'+''.join('; '+l+'\n' for l in Path(ini(prof)).read_text().splitlines() if '=' in l))
 g=TMP/(name+'.gcode');g.unlink(missing_ok=True)
 r2=run(['--export-gcode','--output',str(g),str(out)]);txt=g.read_text() if g.exists() else ''
 with zipfile.ZipFile(out) as z:zok=z.testzip() is None
 return {'name':name,'profile':prof,'parts':items,'3mf':str(out.relative_to(R)),'3mf_written':out.exists(),'zip_crc_ok':zok,'reslice_from_3mf_ok':g.exists(),
  'reslice_errors':(r2.stderr[-400:] if not g.exists() else ''),
  'time':(m.group(1) if (m:=re.search(r'estimated printing time \(normal mode\) = (.*)',txt)) else None),
  'filament_g':float(m.group(1)) if (m:=re.search(r'filament used \[g\] = ([\d.]+)',txt)) else None,
  'config_embedded_by':'PrusaSlicer' if has_cfg else 'slice_production.py (profile text)','extrusion_bounds':extrusion_bounds(txt),
  'gcode_settings_check':{k:(m.group(1).strip() if (m:=re.search(rf'^; {k} = (.*)$',txt,re.M)) else None) for k in ['filament_type','layer_height','nozzle_diameter','perimeters','fill_density','temperature','support_material','support_material_threshold','brim_width']}}
plates=[make_3mf(n,p_,it,pack(it,n),R/'3MF'/f'{n}.3mf') for n,p_,it in PLATES]
singles=[make_3mf('PART_'+k,v['profile'],[k],centred(k,'PART_'+k),R/'3MF/PARTS'/f'PART_{k}.3mf') for k,v in sorted(res.items())]
allb=[v['extrusion_bounds'] for v in res.values()]+[p['extrusion_bounds'] for p in plates+singles]
(R/'VALIDATION/slicer_results.json').write_text(json.dumps({'slicer':run(['--help']).stdout.splitlines()[0],'bed_mm':[BED,BED],'edge_margin_required_mm':EDGE,
 'all_extrusion_inside_bed':all(b and b['inside_bed'] for b in allb),'all_3mf_reslice_ok':all(p['reslice_from_3mf_ok'] and p['zip_crc_ok'] for p in plates+singles),
 'parts':res,'plates':plates,'single_part_3mf':singles},indent=1))
for k,v in res.items():print(f"{k:30s} {v['profile']:16s} ok={v['ok']} {v['time']} {v['filament_g']} g support={v['has_support']} inside={v['extrusion_bounds']['inside_bed']}")
for p in plates+singles:print(p['name'],p['reslice_from_3mf_ok'],p['zip_crc_ok'],p['time'],p['filament_g'],p['extrusion_bounds']['inside_bed'] if p['extrusion_bounds'] else None,p['reslice_errors'][:120])
