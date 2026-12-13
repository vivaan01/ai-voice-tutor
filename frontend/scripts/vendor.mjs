// Copies TalkingHead, HeadAudio and the three.js files they need into public/vendor/.
// The browser loads them with native import() + an import map, so the bundler never touches them.
// Runs automatically after `npm install` (postinstall).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nm = path.join(root, "node_modules");
const out = path.join(root, "public", "vendor");

const THREE_SRC = path.join(nm, "three");
const TH_SRC = path.join(nm, "@met4citizen", "talkinghead", "modules");
const HA_SRC = path.join(nm, "@met4citizen", "headaudio");

function copy(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

// Resolve an import specifier to a file inside node_modules/three.
function resolveThree(spec, fromFile) {
  if (spec === "three") return path.join(THREE_SRC, "build", "three.module.js");
  if (spec.startsWith("three/addons/")) return path.join(THREE_SRC, "examples", "jsm", spec.slice("three/addons/".length));
  if (spec.startsWith(".")) return path.resolve(path.dirname(fromFile), spec);
  return null;
}

const importRe = /(?:import|export)\s*(?:[^'"]*?\sfrom\s*)?['"]([^'"]+)['"]/g;

// Walk the static import graph starting from TalkingHead and copy every three.js file reached.
function vendorThree(entry) {
  const seen = new Set();
  const stack = [];
  const src = fs.readFileSync(entry, "utf8");
  for (const m of src.matchAll(importRe)) {
    const r = resolveThree(m[1], entry);
    if (r && r.startsWith(THREE_SRC)) stack.push(r);
  }
  while (stack.length) {
    const file = stack.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!fs.existsSync(file)) throw new Error(`three.js file not found: ${file}`);
    copy(file, path.join(out, "three", path.relative(THREE_SRC, file)));
    const code = fs.readFileSync(file, "utf8");
    for (const m of code.matchAll(importRe)) {
      const r = resolveThree(m[1], file);
      if (r) stack.push(r);
    }
  }
  return seen.size;
}

fs.rmSync(out, { recursive: true, force: true });

// TalkingHead: all modules (lip-sync language modules are loaded lazily by URL).
for (const f of fs.readdirSync(TH_SRC)) copy(path.join(TH_SRC, f), path.join(out, "talkinghead", f));

// HeadAudio: minified node + worklet + the pre-trained model (dist/ ships .bin, not .mjs).
for (const f of ["headaudio.min.mjs", "headworklet.min.mjs", "model-en-mixed.bin"]) {
  copy(path.join(HA_SRC, "dist", f), path.join(out, "headaudio", f));
}

const n = vendorThree(path.join(TH_SRC, "talkinghead.mjs"));
copy(path.join(THREE_SRC, "LICENSE"), path.join(out, "three", "LICENSE"));
copy(path.join(TH_SRC, "..", "LICENSE"), path.join(out, "talkinghead", "LICENSE"));
copy(path.join(HA_SRC, "LICENSE"), path.join(out, "headaudio", "LICENSE"));
console.log(`vendor: copied TalkingHead, HeadAudio and ${n} three.js files to public/vendor/`);
