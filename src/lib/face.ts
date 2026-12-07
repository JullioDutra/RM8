"use client";

import type * as FaceApi from "@vladmandic/face-api";

let api: typeof FaceApi | null = null;
let loading: Promise<typeof FaceApi> | null = null;

/** Carrega a biblioteca e os modelos (≈12 MB, ficam em cache no navegador). */
export function loadFaceApi(): Promise<typeof FaceApi> {
  if (api) return Promise.resolve(api);
  if (!loading) {
    loading = (async () => {
      const faceapi = await import("@vladmandic/face-api");
      await Promise.all([
        faceapi.nets.ssdMobilenetv1.loadFromUri("/models"),
        faceapi.nets.faceLandmark68Net.loadFromUri("/models"),
        faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
      ]);
      api = faceapi;
      return faceapi;
    })().catch((err) => {
      loading = null;
      throw err;
    });
  }
  return loading;
}

export type DetectedFace = {
  descriptor: number[];
  box: { x: number; y: number; width: number; height: number };
  score: number;
};

type Input = HTMLImageElement | HTMLCanvasElement | HTMLVideoElement;

/** Detecta todos os rostos de uma imagem (usado na indexação das fotos). */
export async function detectAllFaces(input: Input, minConfidence = 0.5): Promise<DetectedFace[]> {
  const faceapi = await loadFaceApi();
  const results = await faceapi
    .detectAllFaces(input, new faceapi.SsdMobilenetv1Options({ minConfidence }))
    .withFaceLandmarks()
    .withFaceDescriptors();
  return results
    .filter((r) => r.detection.box.width >= 24) // ignora rostos minúsculos
    .map((r) => ({
      descriptor: Array.from(r.descriptor),
      box: {
        x: Math.round(r.detection.box.x),
        y: Math.round(r.detection.box.y),
        width: Math.round(r.detection.box.width),
        height: Math.round(r.detection.box.height),
      },
      score: r.detection.score,
    }));
}

/** Detecta o maior rosto (a selfie). */
export async function detectMainFace(input: Input): Promise<DetectedFace | null> {
  const faces = await detectAllFaces(input, 0.6);
  if (!faces.length) return null;
  return faces.reduce((a, b) => (a.box.width * a.box.height >= b.box.width * b.box.height ? a : b));
}

/** Média de vários descritores do mesmo rosto (selfies mais estáveis). */
export function averageDescriptors(list: number[][]): number[] {
  const out = new Array(list[0].length).fill(0);
  for (const d of list) d.forEach((v, i) => (out[i] += v / list.length));
  return out;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Falha ao carregar ${src}`));
    img.src = src;
  });
}
