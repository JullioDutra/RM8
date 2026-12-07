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

/** Distâncias euclidianas entre descritores do face-api. */
export const MATCH_SURE = 0.5;
export const MATCH_MAYBE = 0.58;
