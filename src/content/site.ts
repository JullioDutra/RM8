/**
 * Conteúdo do site – edite aqui sem mexer no resto do código.
 * Datas no formato ISO com fuso de Brasília: "2026-12-12T17:00:00-03:00".
 */

export type Meeting = {
  date: string;
  theme: string;
  description?: string;
  place?: string;
  /** Link de inscrição, da página do evento etc. */
  href?: string;
  /** Página de fotos do evento (ex.: "/fotos/metamorfose") */
  photos?: string;
};

export const PLACE = "Salão da Paróquia São José Operário";

/** Encontros do grupo (os futuros aparecem como "próximos", os passados como "já aconteceram"). */
export const MEETINGS: Meeting[] = [
  {
    // TODO: confirmar data e tema
    date: "2026-12-12T17:00:00-03:00",
    theme: "Tema a definir",
    description: "Encontro semanal do RM8 – venha e traga um amigo!",
    place: PLACE,
  },
  {
    date: "2026-12-05T08:00:00-03:00",
    theme: "Metamorfose",
    description: "Nosso encontro de jovens. As fotos já estão disponíveis!",
    photos: "/fotos/metamorfose",
  },
  {
    date: "2025-11-08T17:00:00-03:00",
    theme: "Caridade – o próximo é Cristo",
    place: PLACE,
  },
];

/**
 * Fotos fixas da galeria. Use `driveId` (ID de um arquivo público do Drive)
 * ou `src` (arquivo colocado em /public/galeria).
 */
export type GalleryPhoto = { driveId?: string; src?: string; alt: string };
export const GALLERY: GalleryPhoto[] = [];

export const INSTAGRAM = "https://instagram.com/jovensrm8";

export function upcomingMeetings(now = new Date()) {
  return MEETINGS.filter((m) => new Date(m.date) >= now).sort((a, b) => +new Date(a.date) - +new Date(b.date));
}

export function pastMeetings(now = new Date()) {
  return MEETINGS.filter((m) => new Date(m.date) < now).sort((a, b) => +new Date(b.date) - +new Date(a.date));
}

const TZ = "America/Sao_Paulo";
export const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: TZ, day: "2-digit" });
export const fmtMonth = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: TZ, month: "short" }).replace(".", "");
export const fmtLong = (iso: string) => {
  const s = new Date(iso).toLocaleDateString("pt-BR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
