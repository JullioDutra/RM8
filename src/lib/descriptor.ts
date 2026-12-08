export const DESCRIPTOR_LENGTH = 128;

export function parseDescriptor(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== DESCRIPTOR_LENGTH) return null;
  if (!value.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  return value as number[];
}

/** pgvector aceita o formato "[0.1,0.2,...]" */
export function toVector(d: number[]) {
  return `[${d.join(",")}]`;
}

/**
 * Limites de distância (euclidiana) entre descritores do face-api, recalibrados com as
 * fotos reais do Metamorfose: acima de ~0,52 começa a aparecer muita gente parecida.
 * Dá para ajustar sem mexer no código via variáveis de ambiente.
 */
export const MATCH_SURE = Number(process.env.MATCH_SURE) || 0.48;
export const MATCH_MAYBE = Number(process.env.MATCH_MAYBE) || 0.52;
/** Rostos "semente": tão perto da selfie que puxam fotos quase idênticas a eles. */
export const MATCH_SEED = 0.45;
/** Quão parecido com uma semente um rosto precisa ser para entrar mesmo mais longe da selfie. */
export const MATCH_LINK = Number(process.env.MATCH_LINK) || 0.4;
export const MATCH_LINK_MAX = 0.58;
