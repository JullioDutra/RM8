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
 * Limites de distância (euclidiana) entre descritores do face-api, calibrados com a
 * busca expandida: mesma pessoa ficou entre 0,31 e 0,59; pessoas diferentes nunca
 * abaixo de 0,62. Dá para ajustar sem mexer no código via variáveis de ambiente.
 */
export const MATCH_SURE = Number(process.env.MATCH_SURE) || 0.55;
export const MATCH_MAYBE = Number(process.env.MATCH_MAYBE) || 0.58;
/** Rostos tão parecidos que entram na média da busca expandida. */
export const MATCH_SEED = 0.45;
