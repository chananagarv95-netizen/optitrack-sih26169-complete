# Optional video SSE thumbnail omission

`VideoTrackingWorkspace` draws both canvases from the retained source media element and fetches complete frame observations separately. It does not consume the generic thumbnail in the live SSE record. Simulation and other API consumers do use that preview, so the default API contract remains unchanged.

The `/api/runs/:id/stream?preview=0` option returns `preview: null` while preserving every other record field. The Video Mode client opts in only after reading the run's actual `mode`. Simulation clients continue to request the default stream. `/state`, worker previews, candidate arrays, telemetry/history, CSV, JSON and NDJSON are unchanged. OpenAPI documents the option. Invalid values return400.

The transport-only test (`node scripts/fsoc-stream-payload-check.mjs`) uses a clearly synthetic480×270 RGB+gray thumbnail fixture; it is not tracking or detector evidence. Measured response sizes:

| SSE response | bytes |
|---|---:|
| Default / explicit preview=1 |692366|
| preview=0 |1062|
| Reduction |691304|

The test verifies exact equality of all non-preview fields, identical default/explicit-full responses, preservation of `/state` previews, terminal done events and invalid-query rejection. Real records contain candidates/metrics, so their total reduction percentage differs; thumbnail bytes saved at this size remain comparable. No FPS improvement is inferred from this transport fixture.

Commands used:

```sh
node node_modules/typescript/lib/tsc.js -p tsconfig.backend.json --outDir /tmp/optitrack-finalization/root/build
# Existing node_modules linked to isolated build; no dependency installation.
FSOC_CHECK_BUILD=/tmp/optitrack-finalization/root/build node scripts/fsoc-stream-payload-check.mjs
```

Result: PASS. The first isolated attempt failed to resolve Fastify before linking existing dependencies; the successful run above used the existing installed packages.
