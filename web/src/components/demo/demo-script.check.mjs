// Headless check of the Demo script: `node src/components/demo/demo-script.check.mjs`
// Drives the exact advance() the page uses and asserts every step is reached in order, without the timeout guard.
import { createJiti } from "../../../node_modules/jiti/lib/jiti.mjs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../../", import.meta.url));
const jiti = createJiti(root, { alias: { "@": root + "src" }, jsx: true });
const { advance, fresh, LAST } = await jiti.import(root + "src/components/demo/DemoWorkspace.tsx");
const R = fresh(), seen = [0];
for (let i = 0; i < 30 * 120 && R.step !== LAST; i++) { advance(R); if (seen.at(-1) !== R.step) seen.push(R.step); }
console.log("steps", seen.join(","), "marks", R.marks.map(m => m.toFixed(2)).join(" "));
if (R.timedOut || seen.join() !== [...Array(LAST + 1).keys()].join()) { console.error("FAIL: demo script did not reach every step in order"); process.exit(1); }
console.log("OK: 12 steps reached in order, sim time", R.marks[LAST].toFixed(2), "s");
