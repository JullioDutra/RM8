/** Vetor do ArcFace (src/lib/arcface.ts). */
export const DESCRIPTOR_LENGTH = 512;

export function parseDescriptor(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== DESCRIPTOR_LENGTH) return null;
  if (!value.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  return value as number[];
}

/** pgvector aceita o formato "[0.1,0.2,...]" */
export function toVector(d: number[]) {
  return `[${d.join(",")}]`;
}

const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

/**
 * Limites de similaridade de cosseno do ArcFace (1 = idêntico). Medido: pessoas diferentes
 * ficam abaixo de ~0,2 e a mesma pessoa em fotos diferentes acima de ~0,5.
 * Ajustáveis sem recompilar via variáveis de ambiente.
 */
export const MATCH_SURE = num(process.env.MATCH_SURE, 0.4);
export const MATCH_MAYBE = num(process.env.MATCH_MAYBE, 0.3);
/** Rostos "semente": tão parecidos com a selfie que puxam fotos quase idênticas a eles. */
export const MATCH_SEED = num(process.env.MATCH_SEED, 0.45);
/** Quão parecido com uma semente um rosto precisa ser para entrar mesmo abaixo de MATCH_MAYBE. */
export const MATCH_LINK = num(process.env.MATCH_LINK, 0.5);
export const MATCH_LINK_MIN = num(process.env.MATCH_LINK_MIN, 0.22);
