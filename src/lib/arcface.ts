"use client";

/**
 * Reconhecimento facial ArcFace (InsightFace MobileFaceNet "w600k_mbf", 512 dimensões)
 * rodando no mesmo TensorFlow.js (WebGL) do face-api – sem baixar outro motor.
 *
 * Bem mais preciso que o modelo de reconhecimento do face-api: nas fotos do Metamorfose
 * pessoas diferentes ficam com similaridade < 0,2 e a mesma pessoa > 0,5.
 * Pesos convertidos por scripts/convert-arcface.py (int8 por canal, 3,5 MB).
 */

type T = { dispose(): void; shape: number[]; data(): Promise<Float32Array> };
// Só as funções do tfjs que usamos (os tipos do pacote não exportam o namespace completo).
type Tf = {
  tensor(values: Float32Array, shape: number[]): T;
  tidy<R>(fn: () => R): R;
  pad(x: T, p: number[][]): T;
  conv2d(x: T, f: T, strides: number, pad: "valid"): T;
  depthwiseConv2d(x: T, f: T, strides: number, pad: "valid"): T;
  add(a: T, b: T): T;
  prelu(x: T, a: T): T;
  reshape(x: T, shape: number[]): T;
  sum(x: T, axis: number): T;
  transpose(x: T, perm: number[]): T;
  matMul(a: T, b: T): T;
  stack(xs: T[]): T;
  sub(a: T, b: T | number): T;
  div(a: T, b: T | number): T;
  cast(x: T, dtype: "float32"): T;
  zeros(shape: number[]): T;
  browser: { fromPixels(c: HTMLCanvasElement): T };
};

type TensorInfo = { shape: number[]; offset: number; dtype: "int8" | "float32"; scale?: number };
type Op =
  | { op: "conv" | "group"; in: string; out: string; w: string; b: string; stride: number; pad: number; k: number; mult: number; group: number }
  | { op: "prelu"; in: string; out: string; a: string }
  | { op: "add"; in: string; in2: string; out: string }
  | { op: "flatten"; in: string; out: string }
  | { op: "dense"; in: string; out: string; w: string; b: string };
type Graph = { bytes: number; input: string; output: string; size: number; ops: Op[]; tensors: Record<string, TensorInfo> };

export const ARC_FILES = ["/models/arcface.json", "/models/arcface.bin"];
/** Plano B sem compactação (mesmo esquema dos modelos do face-api). */
const ARC_RAW = ["/models/raw/arcface.json", "/models/raw/arcface.bin"];
const SIZE = 112;

/** Posições de referência (olhos, nariz, cantos da boca) do ArcFace em 112×112. */
const TEMPLATE: [number, number][] = [
  [38.2946, 51.6963],
  [73.5318, 51.5014],
  [56.0252, 71.7366],
  [41.5493, 92.3655],
  [70.7299, 92.2041],
];

type Model = { tf: Tf; graph: Graph; weights: Record<string, T> };
let model: Promise<Model> | null = null;

async function fetchOk(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Falha ao baixar ${url}`);
  return res;
}

export function loadArcFace(tf: unknown): Promise<Model> {
  model ??= (async () => {
    const get = (files: string[]) =>
      Promise.all([
        fetchOk(files[0]).then((r) => r.json() as Promise<Graph>),
        fetchOk(files[1]).then((r) => r.arrayBuffer()),
      ]).then(([g, b]) => {
        // proxy/servidor que não descompactou o gzip: usa a cópia sem compactação
        if (b.byteLength !== g.bytes) throw new Error("Pesos do ArcFace inválidos");
        return [g, b] as const;
      });
    const [graph, buf] = await get(ARC_FILES).catch(() => get(ARC_RAW));
    const t = tf as Tf;
    const weights: Record<string, T> = {};
    for (const [name, info] of Object.entries(graph.tensors)) {
      const n = info.shape.reduce((a, b) => a * b, 1);
      let values: Float32Array;
      if (info.dtype === "int8") {
        const q = new Int8Array(buf, info.offset, n);
        const cols = info.shape[info.shape.length - 1];
        const scale = new Float32Array(buf, info.scale!, cols);
        values = new Float32Array(n);
        for (let i = 0; i < n; i++) values[i] = q[i] * scale[i % cols];
      } else {
        values = new Float32Array(buf.slice(info.offset, info.offset + n * 4));
      }
      weights[name] = t.tensor(values, info.shape);
    }
    return { tf: t, graph, weights };
  })().catch((err) => {
    model = null;
    throw err;
  });
  return model;
}

function run({ tf, graph, weights }: Model, input: T): T {
  const vals = new Map<string, T>([[graph.input, input]]);
  for (const op of graph.ops) {
    const x = vals.get(op.in)!;
    let y: T;
    switch (op.op) {
      case "conv":
      case "group": {
        const p = op.pad ? tf.pad(x, [[0, 0], [op.pad, op.pad], [op.pad, op.pad], [0, 0]]) : x;
        if (op.op === "conv") {
          y = tf.conv2d(p, weights[op.w], op.stride, "valid");
        } else {
          // convolução em grupos = depthwise com multiplicador + soma dos canais de cada grupo
          y = tf.depthwiseConv2d(p, weights[op.w], op.stride, "valid");
          if (op.k > 1) {
            const [n, h, w] = y.shape;
            // tensores de no máximo 3 dimensões: alguns celulares/GPUs não compilam shaders de 6D
            y = tf.reshape(tf.sum(tf.reshape(y, [n * h * w * op.group, op.k, op.mult]), 1), [n, h, w, op.group * op.mult]);
          }
        }
        y = tf.add(y, weights[op.b]);
        break;
      }
      case "prelu":
        y = tf.prelu(x, weights[op.a]);
        break;
      case "add":
        y = tf.add(x, vals.get(op.in2)!);
        break;
      case "flatten": {
        // o modelo original é NCHW: achata na ordem canal, linha, coluna
        const [n] = x.shape;
        y = tf.reshape(tf.transpose(x, [0, 3, 1, 2]), [n, -1]);
        break;
      }
      case "dense":
        y = tf.add(tf.matMul(x, weights[op.w]), weights[op.b]);
        break;
    }
    vals.set(op.out, y);
  }
  return vals.get(graph.output)!;
}

/** Transformação de similaridade (escala + rotação + translação) que leva src em dst. */
function similarity(src: [number, number][], dst: [number, number][]) {
  const n = src.length;
  let mx = 0, my = 0, ux = 0, uy = 0;
  for (let i = 0; i < n; i++) {
    mx += src[i][0]; my += src[i][1]; ux += dst[i][0]; uy += dst[i][1];
  }
  mx /= n; my /= n; ux /= n; uy /= n;
  let sxx = 0, sxy = 0, v = 0;
  for (let i = 0; i < n; i++) {
    const x = src[i][0] - mx, y = src[i][1] - my, u = dst[i][0] - ux, w = dst[i][1] - uy;
    sxx += x * u + y * w;
    sxy += x * w - y * u;
    v += x * x + y * y;
  }
  const a = sxx / v, b = sxy / v;
  return [a, b, ux - (a * mx - b * my), uy - (b * mx + a * my)] as const;
}

/** 5 pontos do ArcFace a partir dos 68 landmarks do face-api. */
export function fivePoints(p: { x: number; y: number }[]): [number, number][] {
  const avg = (i: number, j: number): [number, number] => {
    let x = 0, y = 0;
    for (let k = i; k <= j; k++) {
      x += p[k].x; y += p[k].y;
    }
    return [x / (j - i + 1), y / (j - i + 1)];
  };
  return [avg(36, 41), avg(42, 47), [p[30].x, p[30].y], [p[48].x, p[48].y], [p[54].x, p[54].y]];
}

/** Recorta e alinha o rosto em 112×112 como no treino do ArcFace. */
export function alignFace(src: CanvasImageSource, points: [number, number][], canvas = document.createElement("canvas")) {
  const [a, b, tx, ty] = similarity(points, TEMPLATE);
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#000";
  g.fillRect(0, 0, SIZE, SIZE);
  g.setTransform(a, b, -b, a, tx, ty);
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0);
  return canvas;
}

/**
 * Lote fixo: a GPU compila um conjunto de shaders por formato de tensor. Com lotes de
 * tamanho variável (1, 7, 23 rostos…) os shaders se acumulavam até a GPU do navegador
 * travar no meio da indexação. Sempre 8 (o último lote é completado com zeros).
 */
const BATCH = 8;

/** Vetores (512, norma 1) dos rostos já alinhados. Similaridade = produto escalar. */
export async function embedFaces(tf: unknown, faces: HTMLCanvasElement[]): Promise<number[][]> {
  if (!faces.length) return [];
  const m = await loadArcFace(tf);
  const result: number[][] = [];
  for (let start = 0; start < faces.length; start += BATCH) {
    const chunk = faces.slice(start, start + BATCH);
    // selfie (1 rosto) usa lote 1: mais rápido no celular e o formato também é sempre o mesmo
    const size = faces.length === 1 ? 1 : BATCH;
    const out = m.tf.tidy(() => {
      const imgs = chunk.map((c) => m.tf.cast(m.tf.browser.fromPixels(c), "float32"));
      while (imgs.length < size) imgs.push(m.tf.zeros([SIZE, SIZE, 3]));
      return run(m, m.tf.div(m.tf.sub(m.tf.stack(imgs), 127.5), 127.5));
    });
    const data = await out.data();
    out.dispose();
    const dim = data.length / size;
    for (let i = 0; i < chunk.length; i++) {
      const v = Array.from(data.subarray(i * dim, (i + 1) * dim));
      const norm = Math.hypot(...v) || 1;
      result.push(v.map((x) => x / norm));
    }
  }
  return result;
}
