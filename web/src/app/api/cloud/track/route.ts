import { CloudFrameSchema, trackCloudFrame } from '@/lib/fsoc-scout/cloud-tracker';
import { analysisSize } from '@/lib/fsoc-scout/analysis-size';
export const runtime = 'nodejs';
export const maxDuration = 15;
export async function GET() {
  return Response.json({service:'OptiTrack hosted tracker',available:!process.env.VERCEL || !!process.env.FSOC_CLOUD_STATE_KEY,analysis:Object.fromEntries((['green_laser','green_live','red_live','flashlight','legacy'] as const).map(p=>[p,analysisSize(p)])),profiles:['green_laser','green_live','red_live','flashlight','legacy'],execution:'server',persistence:'Signed client-held continuation; camera pixels are not persisted',ml:'off'},{headers:{'Cache-Control':'no-store'}});
}
export async function POST(request:Request) {
  try {
    const origin=request.headers.get('origin');
    if(origin && new URL(origin).host!==new URL(request.url).host)return Response.json({error:'Same-origin requests required'},{status:403});
    if(Number(request.headers.get('content-length'))>1_400_000)return Response.json({error:'Frame request too large'},{status:413});
    const text=await request.text();if(text.length>1_400_000)return Response.json({error:'Frame request too large'},{status:413});
    const input=CloudFrameSchema.parse(JSON.parse(text));
    return Response.json(trackCloudFrame(input),{headers:{'Cache-Control':'no-store'}});
  } catch(error) {return Response.json({error:error instanceof Error?error.message:'Tracking failed'},{status:400,headers:{'Cache-Control':'no-store'}});}
}
