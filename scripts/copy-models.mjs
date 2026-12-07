// Copia os modelos de reconhecimento facial para /public/models
// (roda automaticamente após `npm install`).
import { cpSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const src = join("node_modules", "@vladmandic", "face-api", "model");
const dest = join("public", "models");
const prefixes = ["ssd_mobilenetv1_model", "face_landmark_68_model", "face_recognition_model"];

if (!existsSync(src)) {
  console.warn("[copy-models] face-api não encontrado, pulando.");
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
for (const p of prefixes) {
  for (const ext of ["-weights_manifest.json", ".bin"]) {
    cpSync(join(src, p + ext), join(dest, p + ext));
  }
}
console.log("[copy-models] modelos copiados para public/models");
