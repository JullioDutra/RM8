export type EventConfig = {
  slug: string;
  name: string;
  subtitle: string;
  date: string;
  /** Nome da variável de ambiente com o ID da pasta do Drive */
  folderEnv: string;
};

export const EVENTS: EventConfig[] = [
  {
    slug: "metamorfose",
    name: "Metamorfose",
    subtitle: "Encontro de jovens RM8",
    date: "Dezembro 2026",
    folderEnv: "DRIVE_FOLDER_METAMORFOSE",
  },
];

export function getEvent(slug: string) {
  return EVENTS.find((e) => e.slug === slug);
}
