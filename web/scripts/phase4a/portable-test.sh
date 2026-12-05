#!/bin/bash
# Clean-environment test of the portable package (DEL-01). Not a clean MACHINE (none available): a fresh copy at a
# new path, an empty HOME, PATH=/usr/bin:/bin only (no system node, no Homebrew ffmpeg), env -i (no inherited env).
#   scripts/phase4a/portable-test.sh            -> docs/phase4a/checks/portable-test.json
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
T="$ROOT/../portable-test-$(date +%Y%m%d-%H%M%S)"; mkdir -p "$T/home"
cp -Rc "$ROOT/dist/OptiTrack-macos" "$T/OptiTrack-macos"
OUT="${PORTABLE_TEST_OUT:-$ROOT/docs/phase4a/checks/portable-test.json}"; R=()   # PORTABLE_TEST_OUT keeps earlier evidence intact
ok() { R+=("{\"check\":\"$1\",\"pass\":$2,\"detail\":$3}"); echo "$1: $2"; }
for p in 4010 3017; do /usr/sbin/lsof -nP -iTCP:$p -sTCP:LISTEN >/dev/null 2>&1 && { echo "port $p busy"; exit 1; }; done
# secret scan: the package must not contain the Vercel token value
TOKEN=$(sed -n 's/^VERCEL_OIDC_TOKEN=//p' "$ROOT/.env.local" 2>/dev/null | tr -d '"'); if [ -n "$TOKEN" ] && grep -rqF "$TOKEN" "$T/OptiTrack-macos"; then ok secret_scan false '"token value found"'; else ok secret_scan true '"no .env file, no token value"'; fi
START=$(date +%s)
env -i HOME="$T/home" PATH=/usr/bin:/bin /bin/bash "$T/OptiTrack-macos/OptiTrack.command" --no-open > "$T/launcher.log" 2>&1 &
L=$!
for i in $(seq 1 120); do grep -q "OptiTrack is running" "$T/launcher.log" && break; sleep 0.5; done
ok startup "$(grep -q 'OptiTrack is running' "$T/launcher.log" && echo true || echo false)" "\"$(( $(date +%s) - START )) s to ready\""
for u in /dashboard /benchmark /guide /research; do c=$(/usr/bin/curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:3017$u"); ok "page$u" "$([ "$c" = 200 ] && echo true || echo false)" "\"HTTP $c\""; done
NODE="$T/OptiTrack-macos/runtime/node"
# PS simulation run + automatic performance report through the packaged backend
SIM=$("$NODE" -e '
const b="http://127.0.0.1:4010",w=ms=>new Promise(r=>setTimeout(r,ms));(async()=>{
const r=await(await fetch(b+"/api/runs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({profile:"PS26169_COMPLIANCE",duration_s:10,realtime:false,seed:4242,motion:"linear",tracker_policy:"cgt",detector_smear_tolerance_px:24,target:{initial_location:{mode:"position",x_px:1000,y_px:1000}}})})).json();
await fetch(b+"/api/runs/"+r.run_id+"/start",{method:"POST"});let x;for(;;){x=await(await fetch(b+"/api/runs/"+r.run_id)).json();if(["COMPLETED","FAILED","STOPPED"].includes(x.status))break;await w(300);}
const rep=await(await fetch(b+"/api/runs/"+r.run_id+"/report?format=json")).json();const p=rep.performance_report||{};
console.log(JSON.stringify({status:x.status,fields:["duration_s","processing_fps","acquisition_time_s","lock_retention_pct"].filter(k=>k in p||k in (rep.metrics||{})),report_keys:Object.keys(rep).slice(0,12)}));})()')
ok sim_run_and_report "$(echo "$SIM" | grep -q '"status":"COMPLETED"' && echo true || echo false)" "$SIM"
# Backend MP4 analysis (bundled ffmpeg) of the bundled ground-truth sample, scored with its strict truth bundle
MP4=$("$NODE" -e '
const fs=require("fs"),b="http://127.0.0.1:4010",w=ms=>new Promise(r=>setTimeout(r,ms)),S=process.argv[1];(async()=>{
const body=new FormData();body.append("config",JSON.stringify({mode:"video",target_profile:"legacy",beacon_geometry:{shape:"square",size_px:10},tracker_policy:"cgt",realtime:false,preprocess:"none",ml_mode:"off"}));
body.append("file",new File([fs.readFileSync(S+"/linear_clean.mp4")],"linear_clean.mp4",{type:"video/mp4"}));
const c=await(await fetch(b+"/api/video/analyze",{method:"POST",body})).json();if(!c.run_id){console.log(JSON.stringify({status:"REFUSED",error:c.error}));return;}let x;for(;;){x=await(await fetch(b+"/api/runs/"+c.run_id)).json();if(["COMPLETED","FAILED","STOPPED"].includes(x.status))break;await w(300);}
const s=await(await fetch(b+"/api/runs/"+c.run_id+"/references",{method:"POST",headers:{"content-type":"application/json"},body:fs.readFileSync(S+"/linear_clean.truth.json")})).json();const rs=s.reference_scoring||s;
console.log(JSON.stringify({status:x.status,analysis:x.source&&x.source.analysis_width+"x"+x.source.analysis_height,tracker_policy:x.source&&x.source.tracker_policy,detection_pct:rs.detection_rate_percent,centroid_rmse_px:rs.centroid_error_px&&rs.centroid_error_px.rmse}));})()' "$T/OptiTrack-macos/samples/gt-ps-v1")
ok mp4_analysis_bundled_ffmpeg_with_truth "$(echo "$MP4" | grep -q '"status":"COMPLETED"' && echo "$MP4" | grep -q '"centroid_rmse_px":0\.' && echo true || echo false)" "$MP4"
EV=$(/usr/bin/curl -s http://127.0.0.1:4010/api/darkhorse/campaigns | head -c 300 | sed 's/"/\\"/g')
ok evidence_campaigns "$(echo "$EV" | grep -q confirm-v2 && echo true || echo false)" "\"$EV\""
# Benchmark Lab in a real browser on the packaged server, local file chosen like an evaluator would
UI=$(PLAYWRIGHT_CORE="${PLAYWRIGHT_CORE:-}" node "$ROOT/scripts/phase3/benchmark-lab-ui-check.mjs" http://127.0.0.1:3017/benchmark "$T/OptiTrack-macos/samples/gt-ps-v1/linear_clean.mp4" "$T/OptiTrack-macos/samples/gt-ps-v1/linear_clean.ref.csv" "$T/ui.json" 2>&1 | tail -1)
ok benchmark_lab_browser "$( [ -f "$T/ui.json" ] && grep -q '"same_input_both_arms": true' "$T/ui.json" && echo true || echo false)" "$(cat "$T/ui.json" 2>/dev/null | "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);console.log(JSON.stringify({status:j.runs.cgt.status_line,error:j.runs.cgt.tracking_error,errors:j.page_errors.length}))}catch{console.log("null")}})')"
kill $L 2>/dev/null; sleep 2
LEFT=$(pgrep -f "$T/OptiTrack-macos/runtime/node" | wc -l | tr -d ' ')
ok clean_shutdown "$([ "$LEFT" = 0 ] && echo true || echo false)" "\"$LEFT processes left\""
printf '{"test":"portable package, clean environment","package":"%s","results":[%s]}\n' "$T/OptiTrack-macos" "$(IFS=,; echo "${R[*]}")" > "$OUT"
echo "wrote $OUT"
