"use client";

import type * as FaceApi from "@vladmandic/face-api";
import { alignFace, ARC_FILES, embedFaces, fivePoints, loadArcFace } from "@/lib/arcface";

/**
 * Dois conjuntos de modelos:
 * - "selfie": TinyFaceDetector (0,2 MB) – rápido, ideal para um rosto grande e próximo.
 * - "index":  SsdMobilenetv1 (5,6 MB) – mais preciso para fotos de grupo com rostos pequenos.
 * Os dois usam os 68 landmarks do face-api para alinhar o rosto, e o vetor do rosto vem do
 * ArcFace (src/lib/arcface.ts), bem mais preciso que o reconhecimento do face-api.
 */
export type Mode = "selfie" | "index";

const MODELS = "/models";

type Tf = {
  setBackend(name: string): Promise<boolean>;
  ready(): Promise<void>;
  getBackend(): string;
};

let lib: Promise<typeof FaceApi> | null = null;
const loaded: Partial<Record<string, Promise<void>>> = {};
let warmed: Promise<void> | null = null;

/** Importa a biblioteca (≈320 KB gzip) e prepara o backend WebGL. */
export function importFaceApi(): Promise<typeof FaceApi> {
  lib ??= (async () => {
    const faceapi = await import("@vladmandic/face-api");
    const tf = faceapi.tf as unknown as Tf;
    try {
      await tf.setBackend("webgl");
    } catch {
      /* cai para o backend padrão */
    }
    await tf.ready();
    return faceapi;
  })().catch((err) => {
    lib = null;
    throw err;
  });
  return lib;
}

/** Pastas de onde os modelos são baixados: compactada (padrão) e sem compactação (plano B). */
const MODEL_DIRS = [MODELS, `${MODELS}/raw`];

function loadNet(name: string, load: (uri: string) => Promise<void>) {
  loaded[name] ??= (async () => {
    let lastError: unknown;
    for (const uri of MODEL_DIRS) {
      try {
        return await load(uri);
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError;
  })().catch((err) => {
    delete loaded[name];
    throw err;
  });
  return loaded[name]!;
}

export async function loadFaceApi(mode: Mode = "selfie"): Promise<typeof FaceApi> {
  const faceapi = await importFaceApi();
  await Promise.all([
    mode === "selfie"
      ? loadNet("tiny", (uri) => faceapi.nets.tinyFaceDetector.loadFromUri(uri))
      : loadNet("ssd", (uri) => faceapi.nets.ssdMobilenetv1.loadFromUri(uri)),
    loadNet("landmarks", (uri) => faceapi.nets.faceLandmark68Net.loadFromUri(uri)),
    loadNet("arcface", () => loadArcFace(faceapi.tf).then(() => {})),
  ]);
  return faceapi;
}

/**
 * A primeira inferência no WebGL compila os shaders e leva alguns segundos.
 * Fazemos isso com uma imagem vazia enquanto a pessoa ainda está abrindo a câmera.
 */
export function warmup(onError?: (e: unknown) => void): Promise<void> {
  warmed ??= (async () => {
    const faceapi = await loadFaceApi("selfie");
    const c = document.createElement("canvas");
    c.width = c.height = 160;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#888";
    ctx.fillRect(0, 0, 160, 160);
    await faceapi.nets.tinyFaceDetector.locateFaces(c, new faceapi.TinyFaceDetectorOptions({ inputSize: SELFIE_INPUT }));
    await faceapi.nets.faceLandmark68Net.detectLandmarks(c);
    await embedFaces(faceapi.tf, [alignFace(c, [[50, 60], [110, 60], [80, 90], [55, 120], [105, 120]])]);
  })().catch((e) => {
    warmed = null;
    onError?.(e);
  });
  return warmed;
}

export type DetectedFace = {
  descriptor: number[];
  box: { x: number; y: number; width: number; height: number };
  score: number;
};

type Input = HTMLImageElement | HTMLCanvasElement | HTMLVideoElement;

const SELFIE_INPUT = 224;

type Det = { detection: { box: FaceApi.Box; score: number }; landmarks: FaceApi.FaceLandmarks68 };

/** Alinha cada rosto e calcula o vetor ArcFace de todos de uma vez (um lote na GPU). */
async function toFaces(faceapi: typeof FaceApi, input: Input, dets: Det[]): Promise<DetectedFace[]> {
  const embeddings = await embedFaces(
    faceapi.tf,
    dets.map((d) => alignFace(input, fivePoints(d.landmarks.positions))),
  );
  return dets.map((d, i) => {
    const b = d.detection.box;
    return {
      descriptor: embeddings[i],
      box: { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) },
      score: d.detection.score,
    };
  });
}

const largest = <D extends { detection: { box: FaceApi.Box } }>(dets: D[]) =>
  dets.length
    ? dets.reduce((a, b) => (a.detection.box.area >= b.detection.box.area ? a : b))
    : null;

/** Todos os rostos de uma foto (indexação). */
export async function detectAllFaces(input: Input, minConfidence = 0.45): Promise<DetectedFace[]> {
  const faceapi = await loadFaceApi("index");
  const dets = await faceapi
    .detectAllFaces(input, new faceapi.SsdMobilenetv1Options({ minConfidence }))
    .withFaceLandmarks();
  return toFaces(faceapi, input, dets.filter((d) => d.detection.box.width >= 28));
}

/** Maior rosto de um quadro da câmera ou foto (busca). Rápido: detector tiny. */
export async function detectSelfie(input: Input, inputSize = SELFIE_INPUT): Promise<DetectedFace | null> {
  const faceapi = await loadFaceApi("selfie");
  const dets = await faceapi
    .detectAllFaces(input, new faceapi.TinyFaceDetectorOptions({ inputSize, scoreThreshold: 0.5 }))
    .withFaceLandmarks();
  const best = largest(dets);
  return best ? (await toFaces(faceapi, input, [best]))[0] : null;
}

/** Para fotos da galeria: tenta o detector rápido e, se não achar, o mais preciso. */
export async function detectInPhoto(input: Input): Promise<DetectedFace | null> {
  const found = (await detectSelfie(input, 416)) ?? null;
  if (found) return found;
  const all = await detectAllFaces(input, 0.5);
  return all.length ? all.reduce((a, b) => (a.box.width >= b.box.width ? a : b)) : null;
}

/** Média de vários vetores do mesmo rosto (selfie mais estável), normalizada. */
export function averageDescriptors(list: number[][]): number[] {
  const out = new Array(list[0].length).fill(0);
  for (const d of list) d.forEach((v, i) => (out[i] += v));
  const norm = Math.hypot(...out) || 1;
  return out.map((v) => v / norm);
}

/** Similaridade de cosseno (vetores normalizados): 1 = idêntico, < 0,2 = outra pessoa. */
export function similarity(a: number[], b: number[]) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/** Desenha uma fonte num canvas com o maior lado limitado (menos pixels = mais rápido). */
export function toCanvas(
  src: CanvasImageSource & { width?: number; height?: number; videoWidth?: number; videoHeight?: number },
  maxSide: number,
  canvas = document.createElement("canvas"),
) {
  const w = (src.videoWidth || src.width) as number;
  const h = (src.videoHeight || src.height) as number;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")!.drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Abre um arquivo da galeria já reduzido (respeita a orientação EXIF). */
export async function fileToCanvas(file: File, maxSide = 1024) {
  const bmp = await createImageBitmap(file);
  try {
    return toCanvas(bmp, maxSide);
  } finally {
    bmp.close();
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Falha ao carregar a imagem"));
    img.src = src;
  });
}

/** Lista de arquivos dos modelos usados na selfie (para pré-carregar no cache). */
export const SELFIE_MODEL_FILES = [
  ...["tiny_face_detector_model", "face_landmark_68_model"].flatMap((m) => [
    `${MODELS}/${m}-weights_manifest.json`,
    `${MODELS}/${m}.bin`,
  ]),
  ...ARC_FILES,
];
