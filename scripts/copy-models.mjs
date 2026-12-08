// Prepara os modelos de reconhecimento facial em /public/models
// (roda automaticamente após `npm install`).
//
// - public/models/*.bin  → pesos já compactados com gzip (servidos com
//   "Content-Encoding: gzip", ver next.config.ts): ~35% menos download.
// - public/models/raw/   → cópia sem compactação, usada só se a primeira falhar.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const src = join("node_modules", "@vladmandic", "face-api", "model");
const dest = join("public", "models");
const raw = join(dest, "raw");
const models = [
  "tiny_face_detector_model",
  "ssd_mobilenetv1_model",
  "face_landmark_68_model",
];

if (!existsSync(src)) {
  console.warn("[copy-models] face-api não encontrado, pulando.");
  process.exit(0);
}
mkdirSync(raw, { recursive: true });
let before = 0;
let after = 0;
for (const m of models) {
  for (const dir of [dest, raw]) cpSync(join(src, `${m}-weights_manifest.json`), join(dir, `${m}-weights_manifest.json`));
  const bin = readFileSync(join(src, `${m}.bin`));
  const gz = gzipSync(bin, { level: 9 });
  writeFileSync(join(dest, `${m}.bin`), gz);
  writeFileSync(join(raw, `${m}.bin`), bin);
  before += bin.length;
  after += gz.length;
}
// ArcFace (reconhecimento): convertido por scripts/convert-arcface.py, versionado em models/arcface
const arc = join("models", "arcface");
if (existsSync(arc)) {
  for (const dir of [dest, raw]) cpSync(join(arc, "graph.json"), join(dir, "arcface.json"));
  const bin = readFileSync(join(arc, "weights.bin"));
  const gz = gzipSync(bin, { level: 9 });
  writeFileSync(join(dest, "arcface.bin"), gz);
  writeFileSync(join(raw, "arcface.bin"), bin);
  before += bin.length;
  after += gz.length;
}
console.log(
  `[copy-models] modelos prontos em public/models (${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB com gzip)`,
);
