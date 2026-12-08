/** URLs das imagens das fotos (funciona no servidor e no navegador). */

/** Imagem grande direto da CDN do Google (arquivo público do Drive). */
export const largeUrl = (id: string, w = 1600) => `https://lh3.googleusercontent.com/d/${id}=w${w}`;
/** Mesma imagem pelo nosso proxy – usado como plano B. */
export const proxyUrl = (id: string, w = 800) => `/api/drive/image/${id}?w=${w}`;
/** Download em JPEG (as originais são HEIC, que Android/Windows não abrem). */
export const downloadUrl = (id: string, name = "foto") =>
  `/api/drive/download/${id}?name=${encodeURIComponent(name)}`;
export const driveUrl = (id: string) => `https://drive.google.com/file/d/${id}/view`;
