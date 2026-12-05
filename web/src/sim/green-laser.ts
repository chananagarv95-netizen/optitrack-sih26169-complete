import type { Detection, Gate } from './types';
import type { VideoCandidate } from '../lib/fsoc-scout/video-observation';

export interface GreenOptions {
  hue_min: number; hue_max: number; saturation_min: number; dominance_min: number; contrast_min: number;
  core_min_area: number; core_max_area_fraction: number; component_max_area_fraction: number;
  core_max_aspect: number; core_min_compactness: number; core_fraction: number;
  acquire_snr_db: number; track_snr_db: number; evidence_min: number;
  recovery_frames: number; association_radius_fraction: number;
  /**
   * Dominance (g - max(r,b)) at which a *chromatically* pure core earns the same
   * evidence credit a clipped white core earns. 0 disables it, which is the
   * recorded-footage behaviour: only a core clipping all three channels above
   * 220 scores that term. A green laser on an auto-exposed live camera never
   * clips red and blue, so with 0 its quality is capped at 0.75 against an
   * evidence_min of 0.68 — a margin ordinary sensor noise erases. Scaling the
   * credit by measured dominance keeps it discriminative: a laser reaches it,
   * a green shirt or plant does not.
   */
  chroma_core_dominance: number;
  /**
   * Bright-light target (flashlight, torch, lamp spot on a wall). When above 0
   * the green chroma mask is replaced by a LOCAL-CONTRAST luminance mask: a
   * pixel joins the mask only when it stands this many levels above the mean of
   * its own neighbourhood. That is deliberately not a global brightness
   * threshold — a uniformly lit white wall, a window or an over-exposed frame
   * raise their own local mean by the same amount and produce no mask at all.
   * Undefined/0 leaves the green detector byte-for-byte as it was.
   */
  bright_local_contrast?: number;
  /** Absolute luminance floor below which nothing is a bright target. */
  bright_min_luma?: number;
  /** Half-width of the local-background window, px. Must exceed the spot radius. */
  bright_window?: number;
  /**
   * ANALYSIS-ONLY channel order. Every colour test in this detector reads
   * channel 1 as "the target colour", so handing it a [G,R,B] frame points the
   * whole existing green pipeline at the camera's RED channel while every pixel
   * stays exactly where it was. Undefined/'rgb' is the unchanged green
   * behaviour. The reorder lands in a private buffer, so the caller's frame —
   * the one the UI displays — is never written.
   */
  analysis_channels?: 'rgb' | 'grb';
  /**
   * Minimum area of the bright CORE, when that should differ from the minimum
   * area of the component containing it. `core_min_area` keeps doing both jobs
   * by default, so every existing profile is unchanged. Splitting them lets a
   * profile say "the blob must be big enough not to be sensor noise, but its
   * saturated peak may be a single pixel" — which is what a small laser dot
   * actually looks like: a ~4 px component with a 1 px peak.
   */
  core_min_px?: number;
}
export const GREEN_DEFAULTS: GreenOptions = {
  hue_min:75,hue_max:165,saturation_min:.18,dominance_min:18,contrast_min:10,
  core_min_area:3,core_max_area_fraction:.025,component_max_area_fraction:.4,
  core_max_aspect:32,core_min_compactness:.12,core_fraction:.8,
  acquire_snr_db:10,track_snr_db:8,evidence_min:.68,recovery_frames:4,association_radius_fraction:.12,
  chroma_core_dominance:0,
};
/**
 * Live camera. Same mask, components, geometry gates and selection as
 * GREEN_DEFAULTS — only the saturated-core evidence credit is made reachable by
 * a non-clipping green source, and the core area ceiling is relaxed because an
 * auto-exposed dot spreads its green peak wider than a clipped one. Every other
 * threshold is unchanged, so a low-dominance green object still fails.
 */
export const GREEN_LIVE: GreenOptions = {
  ...GREEN_DEFAULTS,
  chroma_core_dominance:150,
  core_max_area_fraction:.05,
};
/**
 * Flashlight / bright light on a darker surface. Same components, background
 * estimate, geometry gates, association and telemetry as the green profiles —
 * only the mask, the core test and the evidence terms change, because a torch
 * spot carries no chroma to score. The geometry ceilings are raised because a
 * torch spot on a wall is an order of magnitude larger than a laser dot, and
 * compactness/aspect are tightened to compensate: a round spot passes, a lit
 * wall edge or a strip light does not.
 */
export const FLASHLIGHT: GreenOptions = {
  ...GREEN_DEFAULTS,
  bright_local_contrast:26, bright_min_luma:120, bright_window:24,
  core_min_area:12, core_max_area_fraction:.08, component_max_area_fraction:.25,
  core_max_aspect:4, core_min_compactness:.30, core_fraction:.55,
  acquire_snr_db:8, track_snr_db:6, evidence_min:.60,
};
/**
 * Red light — experimental, tuned for a small physical laser dot.
 *
 * Mask, components, background estimate, association, scoring weights and
 * telemetry are GREEN_LIVE's, unchanged. Two things differ, both red-only:
 *
 *  - `analysis_channels:'grb'` feeds the detector the camera's red channel,
 *    which is the whole point of the profile.
 *  - `core_min_px:1` lets the bright core be a single pixel. The component
 *    still has to clear `core_min_area` (3 px), which is the gate that actually
 *    rejects sensor noise; re-applying an area test to the peak *inside* an
 *    already-accepted component only rejected real laser dots. A 1 px laser
 *    core on a 4 px component was the single most common rejection in the
 *    small-spot sweep, and removing it cost no false positives against red
 *    LEDs, cushions, skin, specular highlights, warm lamps or red reflections.
 *
 * No threshold was loosened: dominance, hue, saturation, contrast, SNR,
 * compactness, aspect and evidence_min are all GREEN_LIVE's values.
 */
export const RED_LIVE: GreenOptions = { ...GREEN_LIVE, analysis_channels:'grb', core_min_px:1 };
type Evidence = VideoCandidate & { detection: Detection; eligible: boolean; quality: number; track_id: number; age: number; vx: number; vy: number; };

/** Color/core evidence and short candidate continuity only. The existing estimator
 * remains the sole motion-state estimator; no alternative Kalman/tracking loop. */
export class GreenLaserProfile {
  readonly mask: Uint8Array; readonly halo: Uint8Array; readonly stack: Int32Array;
  private integral: Int32Array;
  /** Reused [G,R,B] analysis buffer; only allocated when a profile asks for it. */
  private reordered: Uint8ClampedArray | null = null;
  candidates: VideoCandidate[]=[]; selectedId:number|null=null;
  private previous: Evidence[]=[]; private identity=0; private previousTime:number|null=null;
  private selectedTrack:number|null=null;
  private rejectedFrames=0; private challenger:number|null=null; private challengerFrames=0;
  recoveryReady=false;
  /**
   * Optional ML eligibility gate. Returns the candidate ids it approves;
   * candidates outside that set become ineligible for selection. Mask,
   * components, core/bloom geometry and every diagnostic are unchanged, and the
   * deterministic association score still chooses the winner among approved
   * candidates. Null — the default — leaves the detector exactly as before.
   */
  verifyCandidates:((candidates:VideoCandidate[])=>Set<number>)|null=null;
  /** Ids the gate rejected this frame, exposed for telemetry. */
  mlRejectedIds:number[]=[];
  constructor(readonly width:number,readonly height:number,readonly options:GreenOptions=GREEN_DEFAULTS) {
    const n=width*height;this.mask=new Uint8Array(n);this.halo=new Uint8Array(n);this.stack=new Int32Array(n);this.integral=new Int32Array((width+1)*(height+1));
  }
  /** Pixel indices of every accepted component this frame, addressed by each
   *  candidate's pixel_offset/pixel_count. Valid until the next detect(). */
  get componentPixels():Int32Array { return this.stack; }
  feedback(accepted:boolean) { this.rejectedFrames=accepted?0:this.rejectedFrames+1; }
  /** Swaps R and G into a private buffer. The input frame is never written. */
  private reorder(frame:Uint8ClampedArray):Uint8ClampedArray {
    const out=this.reordered??=new Uint8ClampedArray(frame.length);
    for(let i=0;i<frame.length;i+=3){out[i]=frame[i+1];out[i+1]=frame[i];out[i+2]=frame[i+2];}
    return out;
  }
  detect(frame:Uint8ClampedArray,gate:Gate|null,t=0):Detection|null {
    const started=performance.now(),w=this.width,h=this.height,n=w*h,o=this.options,stride=w+1;
    if(frame.length!==n*3)throw Error('RGB frame size mismatch');
    // Analysis-only channel adaptation: see GreenOptions.analysis_channels.
    const rgb=o.analysis_channels==='grb'?this.reorder(frame):frame;
    this.mask.fill(0);this.halo.fill(0);this.integral.fill(0);this.candidates=[];this.selectedId=null;this.recoveryReady=false;
    const bright=(o.bright_local_contrast??0)>0;
    if(bright) {
      // Luminance summed-area table, then ONE local-contrast pass. Both are
      // O(pixels) and the window lookup is O(1), so the window may be generous.
      // The green channel is the luminance proxy because every downstream
      // measurement -- peak, background, contrast, SNR and the centroid weights
      // -- already reads it; a saturated pure-red or pure-blue source is
      // therefore out of scope for this profile.
      for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){row+=rgb[3*(y*w+x)+1];this.integral[(y+1)*stride+x+1]=row+this.integral[y*stride+x+1];}}
      const win=Math.max(1,Math.round(o.bright_window??24)),floor=o.bright_min_luma??120,lift=o.bright_local_contrast!;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
        const i=y*w+x,g=rgb[3*i+1];
        if(g<floor)continue;
        const x0=Math.max(0,x-win),x1=Math.min(w,x+win+1),y0=Math.max(0,y-win),y1=Math.min(h,y+win+1);
        const sum=this.integral[y1*stride+x1]-this.integral[y0*stride+x1]-this.integral[y1*stride+x0]+this.integral[y0*stride+x0];
        if(g>=sum/((x1-x0)*(y1-y0))+lift)this.mask[i]=this.halo[i]=1;
      }
    } else {
    // Green mask and summed-area table: fixed O(pixels), including white walls.
    for(let y=0;y<h;y++) { let row=0;for(let x=0;x<w;x++) {
      const i=y*w+x,r=rgb[3*i],g=rgb[3*i+1],b=rgb[3*i+2];
      let green=false;
      // Dominance rejects neutral bright backgrounds before expensive HSV math.
      if(g>=40 && g-r>=o.dominance_min && g-b>=o.dominance_min) {
        const lo=Math.min(r,b),d=g-lo,hue=d?60*((b-r)/d+2):0;
        green=d/Math.max(1,g)>=o.saturation_min&&hue>=o.hue_min&&hue<=o.hue_max;
      }
      this.mask[i]=this.halo[i]=Number(green);row+=Number(green);this.integral[(y+1)*stride+x+1]=row+this.integral[y*stride+x+1];
    }}
    for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
      const i=y*w+x;if(this.mask[i]||Math.min(rgb[3*i],rgb[3*i+1],rgb[3*i+2])<220)continue;
      const x0=Math.max(0,x-3),x1=Math.min(w,x+4),y0=Math.max(0,y-3),y1=Math.min(h,y+4);
      if(this.integral[y1*stride+x1]-this.integral[y0*stride+x1]-this.integral[y1*stride+x0]+this.integral[y0*stride+x0]>0)this.mask[i]=1;
    }
    }
    const evidence:Evidence[]=[];
    let seed=0;
    // Components are flood-filled into one shared buffer at a running base, so
    // an accepted component's pixel indices survive for the ML feature
    // extractor. A rejected component leaves `base` where it was, and the next
    // component simply reuses the space, so the buffer stays bounded by the
    // mask size and the algorithm is otherwise unchanged.
    let base=0;
    while(seed<n) {
      while(seed<n&&this.mask[seed]!==1)seed++;
      if(seed===n)break;
      let count=base+1,head=base,minX=w,minY=h,maxX=0,maxY=0,colored=0,peak=0,maxDominance=0;
      this.stack[base]=seed;this.mask[seed]=2;
      while(head<count) {
        const i=this.stack[head++],x=i%w,y=(i/w)|0,g=rgb[3*i+1];
        minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);colored+=this.halo[i];peak=Math.max(peak,g);maxDominance=Math.max(maxDominance,g-Math.max(rgb[3*i],rgb[3*i+2]));
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++) {const xx=x+dx,yy=y+dy,j=yy*w+xx;if(xx>=0&&xx<w&&yy>=0&&yy<h&&this.mask[j]===1){this.mask[j]=2;this.stack[count++]=j;}}
      }
      const pixelCount=count-base;
      if(pixelCount<o.core_min_area)continue;
      const pixelOffset=base;
      const bw=maxX-minX+1,bh=maxY-minY+1;
      // Sample perimeter, never scan each component's entire background rectangle.
      let sum=0,sq=0,bgN=0;
      const background=(x:number,y:number)=>{if(x<0||x>=w||y<0||y>=h)return;const i=y*w+x;if(this.halo[i])return;const v=rgb[3*i+1];sum+=v;sq+=v*v;bgN++;};
      for(let x=minX-6;x<=maxX+6;x+=2){background(x,minY-6);background(x,maxY+6);}
      for(let y=minY-4;y<=maxY+4;y+=2){background(minX-6,y);background(maxX+6,y);}
      const bg=bgN?sum/bgN:peak,std=Math.sqrt(Math.max(1,bgN?sq/bgN-bg*bg:1)),contrast=peak-bg;
      // Saturated compact core is independent of the full green bloom. Complete
      // clipped interiors inside the component bounds, with bounded area work.
      let white=0;
      if(pixelCount<=n*o.component_max_area_fraction)for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++) {const i=y*w+x;if(Math.min(rgb[3*i],rgb[3*i+1],rgb[3*i+2])>=220)white++;}
      const whiteCore=white>=o.core_min_area&&white<=n*o.core_max_area_fraction;
      let area=0,cx0=w,cy0=h,cx1=0,cy1=0,sx=0,sy=0,sxx=0,syy=0,weight=0,grad=0;
      const add=(i:number)=>{const x=i%w,y=(i/w)|0,g=rgb[3*i+1],v=Math.max(0,g-bg);area++;cx0=Math.min(cx0,x);cy0=Math.min(cy0,y);cx1=Math.max(cx1,x);cy1=Math.max(cy1,y);weight+=v;sx+=x*v;sy+=y*v;sxx+=x*x*v;syy+=y*y*v;grad+=Math.max(Math.abs(g-rgb[3*(y*w+Math.max(0,x-1))+1]),Math.abs(g-rgb[3*(Math.max(0,y-1)*w+x)+1]));};
      if(whiteCore) {for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const i=y*w+x;if(Math.min(rgb[3*i],rgb[3*i+1],rgb[3*i+2])>=220)add(i);}}
      // A neutral torch spot has no dominance to threshold on, so the bright
      // profile keeps only the brightness half of the core test.
      else for(let k=base;k<count;k++){const i=this.stack[k],g=rgb[3*i+1];if(g>=bg+contrast*o.core_fraction&&(bright||g-Math.max(rgb[3*i],rgb[3*i+2])>=maxDominance*o.core_fraction))add(i);}
      const cw=cx1-cx0+1,ch=cy1-cy0+1,compact=area?area/(cw*ch):0,aspect=area?Math.max(cw/ch,ch/cw):Infinity;
      const x=weight?sx/weight:(minX+maxX)/2,y=weight?sy/weight:(minY+maxY)/2,support=colored/pixelCount,gradient=area?grad/area:0;
      const snr=20*Math.log10(Math.max(.001,contrast/std));
      // A clipped white core scores the full term. With chroma_core_dominance set,
      // a core that is instead strongly green-dominant earns that term in
      // proportion to its measured dominance, so the credit stays evidence-based.
      const chromaCore=o.chroma_core_dominance>0?Math.min(1,maxDominance/o.chroma_core_dominance):0;
      // Bright profile: the two chroma terms are replaced by local contrast,
      // which is the only evidence a colourless source actually carries. A
      // clipped core still scores the full saturated-core credit; a merely
      // bright one earns it in proportion to its contrast over background.
      const quality=bright
        ?Math.min(1,.30*Math.min(1,contrast/70)+.20*Math.min(1,peak/250)+.20*compact+.30*Math.max(Number(whiteCore),Math.min(1,contrast/140)))
        :Math.min(1,.25*Math.max(0,Math.min(1,contrast/80))+.2*Math.min(1,maxDominance/100)+.15*compact+.15*Math.min(1,peak/250)+.25*Math.max(Number(whiteCore),chromaCore));
      const reasons=[];
      if(pixelCount>n*o.component_max_area_fraction)reasons.push('component_area');
      if(area<(o.core_min_px??o.core_min_area)||area>n*o.core_max_area_fraction)reasons.push('core_area');
      if(aspect>o.core_max_aspect||compact<o.core_min_compactness)reasons.push('core_shape');
      if(contrast<o.contrast_min||weight<=0)reasons.push('contrast');
      if(quality<o.evidence_min)reasons.push('evidence');
      if(snr<o.track_snr_db)reasons.push('snr');
      const detection:Detection={u:x,v:y,peak,bgMean:bg,bgStd:std,snrDb:snr,areaPx:area,blobSigmaPx:weight?Math.sqrt(Math.max(0,(sxx+syy)/weight-x*x-y*y)/2):0,nCandidates:0,latencyMs:0,inGate:!!gate&&Math.hypot(x-gate.u,y-gate.v)<=gate.r};
      base=count;
      evidence.push({id:evidence.length,box:[minX,minY,bw,bh],core_box:area?[cx0,cy0,cw,ch]:null,x,y,area,component_area:pixelCount,core_area:area,pixel_offset:pixelOffset,pixel_count:pixelCount,core_kind:whiteCore?'saturated':'green_peak',halo:support,contrast,gradient,compactness:compact,aspect,quality,peak,dominance:maxDominance,snr_db:snr,bg_mean:bg,bg_std:std,fov_margin_px:Math.min(x,y,w-1-x,h-1-y),rejection:reasons.join(','),eligible:!reasons.length,detection,track_id:0,age:1,vx:0,vy:0});
    }
    // One-to-one temporal candidate matching. This records evidence history,
    // not a separate motion estimator. Prediction comes only from VideoTracker.
    const dt=this.previousTime===null?0:t-this.previousTime,radius=Math.max(12,Math.hypot(w,h)*o.association_radius_fraction);
    const used=new Set<number>();
    for(const c of [...evidence].sort((a,b)=>b.quality-a.quality)) {
      let best:Evidence|undefined,distance=radius;
      for(const p of this.previous){if(used.has(p.track_id))continue;const d=Math.hypot(c.x-p.x,c.y-p.y);if(d<distance){best=p;distance=d;}}
      if(best&&dt>0&&dt<=.5){used.add(best.track_id);c.track_id=best.track_id;c.age=best.age+1;c.vx=(c.x-best.x)/dt;c.vy=(c.y-best.y)/dt;c.previous_distance_px=distance;c.velocity_residual_px_s=Math.hypot(c.vx-best.vx,c.vy-best.vy);}else c.track_id=++this.identity;
      c.predicted_distance_px=gate?Math.hypot(c.x-gate.u,c.y-gate.v):null;
      const continuity=c.track_id===this.selectedTrack ? .10 : 0;
      const near=gate?Math.exp(-(c.predicted_distance_px??0)/Math.max(10,gate.r)):0;
      const velocityConsistency=c.age>2&&c.velocity_residual_px_s!=null?Math.exp(-c.velocity_residual_px_s/Math.max(1,radius/Math.max(dt,.001))):0;
      c.association_score=c.quality+continuity+.04*Math.min(1,c.age/4)+.06*near+.03*velocityConsistency;
    }
    this.mlRejectedIds=[];
    if(this.verifyCandidates) {
      const approved=this.verifyCandidates(evidence as unknown as VideoCandidate[]);
      for(const c of evidence) if(c.eligible&&!approved.has(c.id)) {
        c.eligible=false;
        c.rejection=c.rejection?`${c.rejection},ml_verifier`:'ml_verifier';
        this.mlRejectedIds.push(c.id);
      }
    }
    const choices=evidence.filter(c=>c.eligible).sort((a,b)=>(b.association_score??0)-(a.association_score??0));
    const winner=choices[0];
    if(winner){
      if(this.challenger===winner.track_id)this.challengerFrames++;else{this.challenger=winner.track_id;this.challengerFrames=1;}
      this.recoveryReady=this.rejectedFrames>=o.recovery_frames&&this.challengerFrames>=o.recovery_frames&&winner.quality>=o.evidence_min+.08;
      this.selectedId=winner.id;this.selectedTrack=winner.track_id;winner.detection.nCandidates=evidence.length;winner.detection.latencyMs=performance.now()-started;
    }else{this.challenger=null;this.challengerFrames=0;}
    this.previous=evidence;this.previousTime=t;
    // Every component above the declared minimum area is represented, including
    // rejected geometry. No silent 128-candidate truncation or invisible winner.
    this.candidates=evidence.map(({detection: _d,eligible: _e,vx: _vx,vy: _vy,...c})=>{void _d;void _e;void _vx;void _vy;return c;});
    return winner?.detection??null;
  }
}
