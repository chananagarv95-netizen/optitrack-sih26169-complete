import { z } from 'zod';
import { ReferenceScorer, REFERENCE_CONVENTION } from '../lib/fsoc-scout/reference-scoring';
import { ApiError } from './schema';
import type { RunRecord, Telemetry } from './types';

export const ReferenceBundleSchema = z.object({
  schema_version:z.literal(1), filename:z.string().min(1).max(255),
  input_sha256:z.string().regex(/^[a-f0-9]{64}$/),
  coordinate_space:z.literal('native_unrotated_pixels'),
  source_width:z.number().int().positive(), source_height:z.number().int().positive(),
  frames:z.array(z.object({
    frame_index:z.number().int().min(0), source_timestamp_s:z.number().finite(),
    visible:z.boolean(), u:z.number().finite().nullable(), v:z.number().finite().nullable(),
  }).strict().superRefine((r,ctx)=>{
    if (r.visible && (r.u===null||r.v===null)) ctx.addIssue({code:'custom',message:'Visible reference requires u and v'});
    if (!r.visible && (r.u!==null||r.v!==null)) ctx.addIssue({code:'custom',message:'Invisible reference must use null u and v'});
  })).min(1).max(36000),
}).strict();
export type ReferenceBundle = z.infer<typeof ReferenceBundleSchema>;

/** Stream durable observations; never replay perception or interpolate labels. */
export async function scoreReferences(run: RunRecord, bundle: ReferenceBundle, rows: AsyncIterable<Telemetry>) {
  const invalid = (message:string):never => {throw new ApiError(400,'REFERENCE_MISMATCH',message);};
  if (bundle.input_sha256 !== run.source.media_sha256) invalid('Input SHA-256 does not match retained MP4');
  if (bundle.source_width !== run.source.source_width || bundle.source_height !== run.source.source_height) invalid('Reference dimensions must match unrotated source raster');
  const refs = new Map<number,ReferenceBundle['frames'][number]>();
  for (const ref of bundle.frames) {
    if (refs.has(ref.frame_index)) invalid('Duplicate frame_index');
    if (ref.visible && (ref.u!<0 || ref.u!>bundle.source_width-1 || ref.v!<0 || ref.v!>bundle.source_height-1)) invalid('Reference centroid is outside source raster');
    refs.set(ref.frame_index,ref);
  }
  const sx=Number(run.source.scale_x),sy=Number(run.source.scale_y);
  if (!(sx>0&&sy>0)) invalid('Run does not have a valid native-to-analysis coordinate mapping');
  const scorer=new ReferenceScorer(); let matched=0;
  for await (const row of rows) {
    const ref=refs.get(row.seq-1);
    if(ref) {
      if (!row.frame_input || Math.abs(ref.source_timestamp_s-row.frame_input.source_timestamp_s)>1e-6) invalid('Reference PTS does not match processed frame');
      matched++;
    }
    scorer.add({detected:row.detected,u:row.u===null?null:(row.u+.5)/sx-.5,v:row.v===null?null:(row.v+.5)/sy-.5},ref);
  }
  if(matched!==refs.size) invalid('Reference frame_index was not processed in this run');
  return {...scorer.summary(),convention:REFERENCE_CONVENTION};
}
