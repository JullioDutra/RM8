import "server-only";

const API = "https://www.googleapis.com/drive/v3/files";
const FOLDER_MIME = "application/vnd.google-apps.folder";

export type DriveImage = {
  id: string;
  name: string;
  width?: number;
  height?: number;
};

function apiKey() {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) throw new Error("GOOGLE_API_KEY não configurada");
  return key;
}

type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  imageMediaMetadata?: { width?: number; height?: number };
};

async function listChildren(folderId: string): Promise<DriveFile[]> {
  const out: DriveFile[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields: "nextPageToken, files(id, name, mimeType, imageMediaMetadata(width, height))",
      pageSize: "1000",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      key: apiKey(),
    });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(`${API}?${params}`, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`Drive API ${res.status}: ${await res.text()}`);
    }
    const data = (await res.json()) as { files: DriveFile[]; nextPageToken?: string };
    out.push(...data.files);
    pageToken = data.nextPageToken;
  } while (pageToken);
  return out;
}

/** Lista todas as imagens da pasta (e subpastas) do Drive. */
export async function listFolderImages(folderId: string): Promise<DriveImage[]> {
  const images: DriveImage[] = [];
  const queue = [folderId];
  const seen = new Set<string>();
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const f of await listChildren(id)) {
      if (f.mimeType === FOLDER_MIME) queue.push(f.id);
      else if (f.mimeType.startsWith("image/")) {
        images.push({
          id: f.id,
          name: f.name,
          width: f.imageMediaMetadata?.width,
          height: f.imageMediaMetadata?.height,
        });
      }
    }
  }
  return images.sort((a, b) => a.name.localeCompare(b.name));
}

/** URL de miniatura de um arquivo público do Drive (largura máxima em px). */
export function thumbnailUrl(fileId: string, width: number) {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${width}`;
}

export function isValidDriveId(id: string) {
  return /^[A-Za-z0-9_-]{10,100}$/.test(id);
}
